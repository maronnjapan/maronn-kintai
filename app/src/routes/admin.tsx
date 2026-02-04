import { Hono } from 'hono'
import type { Env, SessionUser, LeaveType } from '../types'
import { leaveTypePaidDays } from '../types'
import { authMiddleware, adminMiddleware } from '../middleware/session'
import {
  userQueries,
  attendanceQueries,
  breakQueries,
  modificationQueries,
  paidLeaveQueries,
} from '../db/queries'
import { getCurrentDate } from '../utils/time'
import { generateCsvRows, generateCsvString } from '../utils/csv'
import { getRecentAlerts, getTodayStatus } from '../services/alert'
import { createAuth0User, resetAuth0Password, deleteAuth0User } from '../services/auth0'

import { DashboardPage } from '../views/pages/dashboard'
import { UsersPage } from '../views/pages/users'
import { AllAttendancePage } from '../views/pages/all-attendance'
import { ExportPage } from '../views/pages/export'
import { AdminAttendanceDetailPage } from '../views/pages/admin-attendance-detail'

type Variables = {
  user: SessionUser
}

const admin = new Hono<{ Bindings: Env; Variables: Variables }>()

// 認証ミドルウェアを適用
admin.use('*', authMiddleware)
admin.use('*', adminMiddleware)

// ダッシュボード
admin.get('/admin/dashboard', async (c) => {
  const user = c.get('user')
  const date = getCurrentDate()

  const { clockedIn, notClockedIn, onLeave } = await getTodayStatus(
    c.env.DB,
    date
  )
  const alerts = await getRecentAlerts(c.env.DB, 7)

  return c.html(
    <DashboardPage
      user={user}
      date={date}
      clockedIn={clockedIn}
      notClockedIn={notClockedIn}
      onLeave={onLeave}
      alerts={alerts}
    />
  )
})

// ダッシュボードAPI
admin.get('/api/admin/dashboard', async (c) => {
  const date = getCurrentDate()
  const { clockedIn, notClockedIn, onLeave } = await getTodayStatus(
    c.env.DB,
    date
  )
  const alerts = await getRecentAlerts(c.env.DB, 7)

  return c.json({ clockedIn, notClockedIn, onLeave, alerts })
})

// アラート一覧API
admin.get('/api/admin/alerts', async (c) => {
  const alerts = await getRecentAlerts(c.env.DB, 7)
  return c.json(alerts)
})

// ユーザー管理画面
admin.get('/admin/users', async (c) => {
  const user = c.get('user')
  const searchQuery = c.req.query('q')

  const users = searchQuery
    ? await userQueries.search(c.env.DB, searchQuery)
    : await userQueries.findAll(c.env.DB)

  return c.html(
    <UsersPage user={user} users={users} searchQuery={searchQuery} />
  )
})

// ユーザー一覧API
admin.get('/api/admin/users', async (c) => {
  const users = await userQueries.findAll(c.env.DB)
  return c.json(users)
})

// ユーザー作成
// 注: roleはAuth0のpermissionsで管理するため、DBには保存しない
admin.post('/api/admin/users', async (c) => {
  const user = c.get('user')
  const formData = await c.req.formData()

  const employeeId = formData.get('employee_id') as string
  const name = formData.get('name') as string
  // roleはAuth0のpermissionsで管理するため、フォームからは受け取らない

  // 社員IDの重複チェック
  const existing = await userQueries.findByEmployeeId(c.env.DB, employeeId)
  if (existing) {
    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="この社員IDは既に使用されています"
        messageType="error"
      />
    )
  }

  try {
    // Auth0にユーザーを作成
    const { auth0UserId, password } = await createAuth0User(
      c.env,
      employeeId,
      name
    )

    // DBにユーザーを作成（roleはAuth0で管理）
    await userQueries.create(c.env.DB, {
      employee_id: employeeId,
      name,
      auth0_user_id: auth0UserId,
    })

    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="ユーザーを登録しました"
        messageType="success"
        showPasswordModal={true}
        passwordInfo={{
          employeeId,
          name,
          password,
        }}
      />
    )
  } catch (error) {
    console.error('User creation error:', error)
    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="ユーザーの作成に失敗しました"
        messageType="error"
      />
    )
  }
})

// ユーザー更新
// 注: roleはAuth0のpermissionsで管理するため、DBでは更新しない
admin.post('/api/admin/users/update', async (c) => {
  const formData = await c.req.formData()

  const id = formData.get('id') as string
  const name = formData.get('name') as string
  // roleはAuth0のpermissionsで管理するため、フォームからは受け取らない
  const paidLeaveBalance = parseFloat(
    formData.get('paid_leave_balance') as string
  )

  const targetUser = await userQueries.findById(c.env.DB, id)
  if (!targetUser) {
    return c.redirect('/admin/users?error=user_not_found')
  }

  // 有給残高の変更があれば履歴を記録
  if (targetUser.paid_leave_balance !== paidLeaveBalance) {
    const diff = paidLeaveBalance - targetUser.paid_leave_balance
    await paidLeaveQueries.create(c.env.DB, {
      user_id: id,
      amount: Math.abs(diff),
      transaction_type: diff > 0 ? 'grant' : 'use',
      date: getCurrentDate(),
    })
  }

  await userQueries.update(c.env.DB, id, {
    name,
    paid_leave_balance: paidLeaveBalance,
  })

  return c.redirect('/admin/users')
})

// パスワードリセット
admin.post('/api/admin/users/reset-password', async (c) => {
  const user = c.get('user')
  const formData = await c.req.formData()
  const id = formData.get('id') as string

  const targetUser = await userQueries.findById(c.env.DB, id)
  if (!targetUser || !targetUser.auth0_user_id) {
    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="ユーザーが見つかりません"
        messageType="error"
      />
    )
  }

  try {
    const password = await resetAuth0Password(c.env, targetUser.auth0_user_id)

    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="パスワードをリセットしました"
        messageType="success"
        showPasswordModal={true}
        passwordInfo={{
          employeeId: targetUser.employee_id,
          name: targetUser.name,
          password,
        }}
      />
    )
  } catch (error) {
    console.error('Password reset error:', error)
    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="パスワードのリセットに失敗しました"
        messageType="error"
      />
    )
  }
})

// ユーザー削除
admin.post('/api/admin/users/delete', async (c) => {
  const user = c.get('user')
  const formData = await c.req.formData()
  const id = formData.get('id') as string

  const targetUser = await userQueries.findById(c.env.DB, id)
  if (!targetUser) {
    return c.redirect('/admin/users?error=user_not_found')
  }

  // 自分自身は削除できない
  if (targetUser.id === user.id) {
    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="自分自身は削除できません"
        messageType="error"
      />
    )
  }

  try {
    // Auth0からユーザーを削除
    if (targetUser.auth0_user_id) {
      await deleteAuth0User(c.env, targetUser.auth0_user_id)
    }

    // DBからユーザーを削除（CASCADE設定により勤怠データも削除される）
    await userQueries.delete(c.env.DB, id)

    return c.redirect('/admin/users')
  } catch (error) {
    console.error('User deletion error:', error)
    const users = await userQueries.findAll(c.env.DB)
    return c.html(
      <UsersPage
        user={user}
        users={users}
        message="ユーザーの削除に失敗しました"
        messageType="error"
      />
    )
  }
})

// 有給付与API
admin.post('/api/admin/users/:id/paid-leave', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json<{ amount: number }>()

  const targetUser = await userQueries.findById(c.env.DB, id)
  if (!targetUser) {
    return c.json({ error: 'User not found' }, 404)
  }

  await paidLeaveQueries.create(c.env.DB, {
    user_id: id,
    amount: body.amount,
    transaction_type: 'grant',
    date: getCurrentDate(),
  })

  return c.json({ success: true })
})

// 全従業員勤怠一覧
admin.get('/admin/attendance', async (c) => {
  const user = c.get('user')
  const date = c.req.query('date') || getCurrentDate()

  const allUsers = await userQueries.findAll(c.env.DB)
  const attendances = await attendanceQueries.findByDate(c.env.DB, date)

  return c.html(
    <AllAttendancePage
      user={user}
      date={date}
      attendances={attendances}
      allUsers={allUsers}
    />
  )
})

// 全従業員勤怠API
admin.get('/api/admin/attendance', async (c) => {
  const yearMonth = c.req.query('month') || getCurrentDate().slice(0, 7)
  const attendances = await attendanceQueries.findAllByMonth(c.env.DB, yearMonth)
  return c.json(attendances)
})

// 管理者用勤怠詳細画面
admin.get('/admin/attendance/:userId/:date', async (c) => {
  const currentUser = c.get('user')
  const userId = c.req.param('userId')
  const date = c.req.param('date')

  const targetUser = await userQueries.findById(c.env.DB, userId)
  if (!targetUser) {
    return c.redirect('/admin/attendance')
  }

  const attendance = await attendanceQueries.findWithBreaks(
    c.env.DB,
    userId,
    date
  )
  const modifications = attendance
    ? await modificationQueries.findByAttendanceId(c.env.DB, attendance.id)
    : []

  return c.html(
    <AdminAttendanceDetailPage
      currentUser={currentUser}
      targetUser={targetUser}
      date={date}
      attendance={attendance}
      modifications={modifications}
    />
  )
})

// 管理者用勤怠修正API
admin.post('/api/admin/attendance/:userId/:date', async (c) => {
  const currentUser = c.get('user')
  const userId = c.req.param('userId')
  const date = c.req.param('date')

  const targetUser = await userQueries.findById(c.env.DB, userId)
  if (!targetUser) {
    return c.redirect('/admin/attendance')
  }

  const formData = await c.req.formData()
  const leaveType = formData.get('leave_type') as LeaveType
  const leaveDetail = formData.get('leave_detail') as string | null
  const clockIn = formData.get('clock_in') as string | null
  const clockOut = formData.get('clock_out') as string | null
  const reason = formData.get('reason') as string | null

  // その他休暇の場合は詳細必須
  if (leaveType === 'other' && !leaveDetail) {
    const attendance = await attendanceQueries.findWithBreaks(
      c.env.DB,
      userId,
      date
    )
    const modifications = attendance
      ? await modificationQueries.findByAttendanceId(c.env.DB, attendance.id)
      : []

    return c.html(
      <AdminAttendanceDetailPage
        currentUser={currentUser}
        targetUser={targetUser}
        date={date}
        attendance={attendance}
        modifications={modifications}
        message="その他休暇の場合は詳細を入力してください"
        messageType="error"
      />
    )
  }

  // 既存の勤怠データを取得
  const existing = await attendanceQueries.findByUserAndDate(
    c.env.DB,
    userId,
    date
  )

  // 時刻変更がある場合は理由が必須
  const hasTimeChange =
    (clockIn && existing?.clock_in !== clockIn) ||
    (clockOut && existing?.clock_out !== clockOut)

  if (hasTimeChange && !reason) {
    const attendance = await attendanceQueries.findWithBreaks(
      c.env.DB,
      userId,
      date
    )
    const modifications = attendance
      ? await modificationQueries.findByAttendanceId(c.env.DB, attendance.id)
      : []

    return c.html(
      <AdminAttendanceDetailPage
        currentUser={currentUser}
        targetUser={targetUser}
        date={date}
        attendance={attendance}
        modifications={modifications}
        message="時刻変更時は修正理由を入力してください"
        messageType="error"
      />
    )
  }

  // 勤怠データを保存
  const attendanceRecord = await attendanceQueries.upsert(c.env.DB, {
    user_id: userId,
    date,
    clock_in: clockIn || null,
    clock_out: clockOut || null,
    leave_type: leaveType,
    leave_detail: leaveType === 'other' ? leaveDetail : null,
  })

  // 修正履歴を記録
  if (reason && hasTimeChange) {
    if (existing?.clock_in !== clockIn) {
      await modificationQueries.create(c.env.DB, {
        attendance_id: attendanceRecord.id,
        modified_by: currentUser.id,
        field_name: '出勤時刻',
        old_value: existing?.clock_in || null,
        new_value: clockIn || null,
        reason,
      })
    }
    if (existing?.clock_out !== clockOut) {
      await modificationQueries.create(c.env.DB, {
        attendance_id: attendanceRecord.id,
        modified_by: currentUser.id,
        field_name: '退勤時刻',
        old_value: existing?.clock_out || null,
        new_value: clockOut || null,
        reason,
      })
    }
  }

  // 中抜けデータを更新
  const breaks: Array<{ break_start: string; break_end: string | null }> = []
  for (let i = 0; i < 10; i++) {
    const start = formData.get(`breaks[${i}][start]`) as string | null
    const end = formData.get(`breaks[${i}][end]`) as string | null
    if (start) {
      breaks.push({ break_start: start, break_end: end || null })
    }
  }
  await breakQueries.replaceAll(c.env.DB, attendanceRecord.id, breaks)

  // 有給消化処理
  const oldLeaveType = existing?.leave_type || 'none'
  const oldPaidDays = leaveTypePaidDays[oldLeaveType]
  const newPaidDays = leaveTypePaidDays[leaveType]

  if (oldPaidDays !== newPaidDays) {
    const diff = newPaidDays - oldPaidDays
    if (diff > 0) {
      await paidLeaveQueries.create(c.env.DB, {
        user_id: userId,
        amount: diff,
        transaction_type: 'use',
        date,
      })
    } else if (diff < 0) {
      await paidLeaveQueries.create(c.env.DB, {
        user_id: userId,
        amount: Math.abs(diff),
        transaction_type: 'grant',
        date,
      })
    }
  }

  const updatedAttendance = await attendanceQueries.findWithBreaks(
    c.env.DB,
    userId,
    date
  )
  const modifications = await modificationQueries.findByAttendanceId(
    c.env.DB,
    attendanceRecord.id
  )

  return c.html(
    <AdminAttendanceDetailPage
      currentUser={currentUser}
      targetUser={targetUser}
      date={date}
      attendance={updatedAttendance}
      modifications={modifications}
      message="保存しました"
      messageType="success"
    />
  )
})

// CSVエクスポート画面
admin.get('/admin/export', (c) => {
  const user = c.get('user')
  return c.html(<ExportPage user={user} />)
})

// CSVエクスポートAPI
admin.get('/api/admin/export', async (c) => {
  const yearMonth = c.req.query('month') || getCurrentDate().slice(0, 7)

  const attendances = await attendanceQueries.findAllByMonth(c.env.DB, yearMonth)
  const rows = generateCsvRows(attendances)
  const csv = generateCsvString(rows)

  const filename = `勤怠_${yearMonth.replace('-', '')}.csv`

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
})

export { admin }
