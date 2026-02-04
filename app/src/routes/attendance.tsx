import { Hono } from 'hono'
import type { Env, SessionUser, ClockStatus, LeaveType } from '../types'
import { leaveTypePaidDays } from '../types'
import { authMiddleware } from '../middleware/session'
import {
  attendanceQueries,
  breakQueries,
  modificationQueries,
  paidLeaveQueries,
  userQueries,
} from '../db/queries'
import { getCurrentDate, getCurrentTime, isCurrentMonth } from '../utils/time'
import { ClockPage, ClockArea } from '../views/pages/clock'
import { AttendanceListPage } from '../views/pages/attendance-list'
import { AttendanceDetailPage } from '../views/pages/attendance-detail'

type Variables = {
  user: SessionUser
}

const attendance = new Hono<{ Bindings: Env; Variables: Variables }>()

// 認証ミドルウェアを適用
attendance.use('*', authMiddleware)

// 打刻状態を判定
function getClockStatus(
  attendance: Awaited<ReturnType<typeof attendanceQueries.findWithBreaks>>
): ClockStatus {
  if (!attendance) {
    return 'not_clocked_in'
  }

  // 中抜け中かチェック
  const openBreak = attendance.breaks.find((b) => !b.break_end)
  if (openBreak) {
    return 'on_break'
  }

  if (attendance.clock_out) {
    return 'clocked_out'
  }

  if (attendance.clock_in) {
    return 'clocked_in'
  }

  return 'not_clocked_in'
}

// 打刻画面（ホーム）
attendance.get('/', async (c) => {
  const user = c.get('user')
  const date = getCurrentDate()
  const currentTime = getCurrentTime()

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )
  const status = getClockStatus(attendanceData)

  return c.html(
    <ClockPage
      user={user}
      date={date}
      currentTime={currentTime}
      status={status}
      attendance={attendanceData}
    />
  )
})

// 現在時刻取得（htmx更新用）
attendance.get('/api/attendance/current-time', (c) => {
  return c.text(getCurrentTime())
})

// 本日の打刻状況取得
attendance.get('/api/attendance/today', async (c) => {
  const user = c.get('user')
  const date = getCurrentDate()

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )
  const status = getClockStatus(attendanceData)

  return c.json({
    status,
    attendance: attendanceData,
    currentTime: getCurrentTime(),
  })
})

// 出勤打刻
attendance.post('/api/attendance/clock-in', async (c) => {
  const user = c.get('user')
  const date = getCurrentDate()
  const time = getCurrentTime()

  // 出勤時刻を設定（同日内で複数回押した場合は上書き）
  await attendanceQueries.upsert(c.env.DB, {
    user_id: user.id,
    date,
    clock_in: time,
  })

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )
  const status = getClockStatus(attendanceData)

  return c.html(
    <ClockArea
      user={user}
      date={date}
      currentTime={getCurrentTime()}
      status={status}
      attendance={attendanceData}
      message={`出勤しました ${time}`}
      messageType="success"
    />
  )
})

// 退勤打刻
attendance.post('/api/attendance/clock-out', async (c) => {
  const user = c.get('user')
  const date = getCurrentDate()
  const time = getCurrentTime()

  const existing = await attendanceQueries.findByUserAndDate(
    c.env.DB,
    user.id,
    date
  )

  if (!existing || !existing.clock_in) {
    return c.html(
      <ClockArea
        user={user}
        date={date}
        currentTime={getCurrentTime()}
        status="not_clocked_in"
        attendance={null}
        message="先に出勤打刻してください"
        messageType="error"
      />
    )
  }

  // 中抜け中かチェック
  const openBreak = await breakQueries.findOpenBreak(c.env.DB, existing.id)
  if (openBreak) {
    const attendanceData = await attendanceQueries.findWithBreaks(
      c.env.DB,
      user.id,
      date
    )
    return c.html(
      <ClockArea
        user={user}
        date={date}
        currentTime={getCurrentTime()}
        status="on_break"
        attendance={attendanceData}
        message="中抜けを終了してから退勤してください"
        messageType="error"
      />
    )
  }

  // 退勤時刻を設定（同日内で複数回押した場合は上書き）
  await attendanceQueries.update(c.env.DB, existing.id, {
    clock_out: time,
  })

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )
  const status = getClockStatus(attendanceData)

  return c.html(
    <ClockArea
      user={user}
      date={date}
      currentTime={getCurrentTime()}
      status={status}
      attendance={attendanceData}
      message={`退勤しました ${time}`}
      messageType="success"
    />
  )
})

// 中抜け開始
attendance.post('/api/attendance/break-start', async (c) => {
  const user = c.get('user')
  const date = getCurrentDate()
  const time = getCurrentTime()

  const existing = await attendanceQueries.findByUserAndDate(
    c.env.DB,
    user.id,
    date
  )

  if (!existing || !existing.clock_in) {
    return c.html(
      <ClockArea
        user={user}
        date={date}
        currentTime={getCurrentTime()}
        status="not_clocked_in"
        attendance={null}
        message="先に出勤打刻してください"
        messageType="error"
      />
    )
  }

  // 既に中抜け中かチェック
  const openBreak = await breakQueries.findOpenBreak(c.env.DB, existing.id)
  if (openBreak) {
    const attendanceData = await attendanceQueries.findWithBreaks(
      c.env.DB,
      user.id,
      date
    )
    return c.html(
      <ClockArea
        user={user}
        date={date}
        currentTime={getCurrentTime()}
        status="on_break"
        attendance={attendanceData}
        message="既に中抜け中です"
        messageType="error"
      />
    )
  }

  // 中抜け開始（新規レコードとして追加）
  await breakQueries.create(c.env.DB, {
    attendance_id: existing.id,
    break_start: time,
  })

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )
  const status = getClockStatus(attendanceData)

  return c.html(
    <ClockArea
      user={user}
      date={date}
      currentTime={getCurrentTime()}
      status={status}
      attendance={attendanceData}
      message={`中抜け開始 ${time}`}
      messageType="success"
    />
  )
})

// 中抜け終了
attendance.post('/api/attendance/break-end', async (c) => {
  const user = c.get('user')
  const date = getCurrentDate()
  const time = getCurrentTime()

  const existing = await attendanceQueries.findByUserAndDate(
    c.env.DB,
    user.id,
    date
  )

  if (!existing) {
    return c.html(
      <ClockArea
        user={user}
        date={date}
        currentTime={getCurrentTime()}
        status="not_clocked_in"
        attendance={null}
        message="勤怠記録がありません"
        messageType="error"
      />
    )
  }

  // 中抜け中かチェック
  const openBreak = await breakQueries.findOpenBreak(c.env.DB, existing.id)
  if (!openBreak) {
    const attendanceData = await attendanceQueries.findWithBreaks(
      c.env.DB,
      user.id,
      date
    )
    const status = getClockStatus(attendanceData)
    return c.html(
      <ClockArea
        user={user}
        date={date}
        currentTime={getCurrentTime()}
        status={status}
        attendance={attendanceData}
        message="中抜け中ではありません"
        messageType="error"
      />
    )
  }

  // 中抜け終了
  await breakQueries.endBreak(c.env.DB, openBreak.id, time)

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )
  const status = getClockStatus(attendanceData)

  return c.html(
    <ClockArea
      user={user}
      date={date}
      currentTime={getCurrentTime()}
      status={status}
      attendance={attendanceData}
      message={`中抜け終了 ${time}`}
      messageType="success"
    />
  )
})

// 勤怠一覧画面
attendance.get('/attendance', async (c) => {
  const user = c.get('user')
  const yearMonth = c.req.query('month') || getCurrentDate().slice(0, 7)

  const attendances = await attendanceQueries.findByUserAndMonth(
    c.env.DB,
    user.id,
    yearMonth
  )

  return c.html(
    <AttendanceListPage
      user={user}
      yearMonth={yearMonth}
      attendances={attendances}
    />
  )
})

// 勤怠詳細画面
attendance.get('/attendance/:date', async (c) => {
  const user = c.get('user')
  const date = c.req.param('date')
  const yearMonth = date.slice(0, 7)

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )

  const modifications = attendanceData
    ? await modificationQueries.findByAttendanceId(c.env.DB, attendanceData.id)
    : []

  // 編集権限チェック：一般従業員は当月のみ編集可能
  const canEdit = user.role === 'admin' || isCurrentMonth(yearMonth)

  return c.html(
    <AttendanceDetailPage
      user={user}
      date={date}
      attendance={attendanceData}
      modifications={modifications}
      canEdit={canEdit}
    />
  )
})

// 勤怠修正API
attendance.post('/api/attendance/:date', async (c) => {
  const user = c.get('user')
  const date = c.req.param('date')
  const yearMonth = date.slice(0, 7)

  // 編集権限チェック
  const canEdit = user.role === 'admin' || isCurrentMonth(yearMonth)
  if (!canEdit) {
    return c.redirect(`/attendance/${date}?error=permission_denied`)
  }

  const formData = await c.req.formData()
  const leaveType = formData.get('leave_type') as LeaveType
  const leaveDetail = formData.get('leave_detail') as string | null
  const clockIn = formData.get('clock_in') as string | null
  const clockOut = formData.get('clock_out') as string | null
  const reason = formData.get('reason') as string | null

  // その他休暇の場合は詳細必須
  if (leaveType === 'other' && !leaveDetail) {
    const attendanceData = await attendanceQueries.findWithBreaks(
      c.env.DB,
      user.id,
      date
    )
    const modifications = attendanceData
      ? await modificationQueries.findByAttendanceId(c.env.DB, attendanceData.id)
      : []

    return c.html(
      <AttendanceDetailPage
        user={user}
        date={date}
        attendance={attendanceData}
        modifications={modifications}
        canEdit={canEdit}
        message="その他休暇の場合は詳細を入力してください"
        messageType="error"
      />
    )
  }

  // 既存の勤怠データを取得
  let existing = await attendanceQueries.findByUserAndDate(c.env.DB, user.id, date)

  // 時刻変更がある場合は理由が必須
  const hasTimeChange =
    (clockIn && existing?.clock_in !== clockIn) ||
    (clockOut && existing?.clock_out !== clockOut)

  if (hasTimeChange && !reason) {
    const attendanceData = await attendanceQueries.findWithBreaks(
      c.env.DB,
      user.id,
      date
    )
    const modifications = attendanceData
      ? await modificationQueries.findByAttendanceId(c.env.DB, attendanceData.id)
      : []

    return c.html(
      <AttendanceDetailPage
        user={user}
        date={date}
        attendance={attendanceData}
        modifications={modifications}
        canEdit={canEdit}
        message="時刻変更時は修正理由を入力してください"
        messageType="error"
      />
    )
  }

  // 勤怠データを保存
  const attendanceRecord = await attendanceQueries.upsert(c.env.DB, {
    user_id: user.id,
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
        modified_by: user.id,
        field_name: '出勤時刻',
        old_value: existing?.clock_in || null,
        new_value: clockIn || null,
        reason,
      })
    }
    if (existing?.clock_out !== clockOut) {
      await modificationQueries.create(c.env.DB, {
        attendance_id: attendanceRecord.id,
        modified_by: user.id,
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
    // 差分を計算して有給残高を更新
    const diff = newPaidDays - oldPaidDays
    if (diff > 0) {
      // 消化
      await paidLeaveQueries.create(c.env.DB, {
        user_id: user.id,
        amount: diff,
        transaction_type: 'use',
        date,
      })
    } else if (diff < 0) {
      // 戻し（マイナスの消化 = 付与扱い）
      await paidLeaveQueries.create(c.env.DB, {
        user_id: user.id,
        amount: Math.abs(diff),
        transaction_type: 'grant',
        date,
      })
    }
  }

  // 更新後のデータを取得
  const updatedAttendance = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )
  const modifications = await modificationQueries.findByAttendanceId(
    c.env.DB,
    attendanceRecord.id
  )

  // ユーザー情報を更新（有給残高が変わっている可能性）
  const updatedUser = await userQueries.findById(c.env.DB, user.id)

  return c.html(
    <AttendanceDetailPage
      user={{
        ...user,
        paid_leave_balance: updatedUser?.paid_leave_balance || user.paid_leave_balance,
      }}
      date={date}
      attendance={updatedAttendance}
      modifications={modifications}
      canEdit={canEdit}
      message="保存しました"
      messageType="success"
    />
  )
})

// 月別勤怠一覧API
attendance.get('/api/attendance', async (c) => {
  const user = c.get('user')
  const yearMonth = c.req.query('month') || getCurrentDate().slice(0, 7)

  const attendances = await attendanceQueries.findByUserAndMonth(
    c.env.DB,
    user.id,
    yearMonth
  )

  return c.json(attendances)
})

// 日別勤怠詳細API
attendance.get('/api/attendance/:date', async (c) => {
  const user = c.get('user')
  const date = c.req.param('date')

  const attendanceData = await attendanceQueries.findWithBreaks(
    c.env.DB,
    user.id,
    date
  )

  return c.json(attendanceData)
})

// 有給残数取得API
attendance.get('/api/paid-leave/balance', async (c) => {
  const user = c.get('user')
  return c.json({ balance: user.paid_leave_balance })
})

export { attendance }
