import type { Alert, AlertType, User, Attendance } from '../types'
import { attendanceQueries, userQueries, breakQueries } from '../db/queries'

// 指定日のアラートを取得
export async function getAlertsForDate(
  db: D1Database,
  date: string
): Promise<Alert[]> {
  const users = await userQueries.findAll(db)
  const alerts: Alert[] = []

  for (const user of users) {
    const attendance = await attendanceQueries.findByUserAndDate(
      db,
      user.id,
      date
    )

    // 休暇設定ありならスキップ
    if (attendance?.leave_type && attendance.leave_type !== 'none') {
      continue
    }

    if (!attendance || (!attendance.clock_in && !attendance.clock_out)) {
      // 打刻なし
      alerts.push({
        user_id: user.id,
        user_name: user.name,
        employee_id: user.employee_id,
        date,
        type: 'no_attendance',
      })
    } else if (attendance.clock_out && !attendance.clock_in) {
      // 出勤忘れ（退勤記録があるが出勤記録がない）
      alerts.push({
        user_id: user.id,
        user_name: user.name,
        employee_id: user.employee_id,
        date,
        type: 'clock_in_missing',
      })
    } else if (attendance.clock_in && !attendance.clock_out) {
      // 退勤忘れ（出勤記録があるが退勤記録がない）
      alerts.push({
        user_id: user.id,
        user_name: user.name,
        employee_id: user.employee_id,
        date,
        type: 'clock_out_missing',
      })
    } else if (attendance.clock_in && attendance.clock_out) {
      // 中抜け終了忘れチェック
      const breaks = await breakQueries.findByAttendanceId(db, attendance.id)
      const openBreak = breaks.find((b) => !b.break_end)
      if (openBreak) {
        alerts.push({
          user_id: user.id,
          user_name: user.name,
          employee_id: user.employee_id,
          date,
          type: 'break_end_missing',
        })
      }
    }
  }

  return alerts
}

// 過去数日間のアラートを取得
export async function getRecentAlerts(
  db: D1Database,
  days: number = 7
): Promise<Alert[]> {
  const alerts: Alert[] = []
  const today = new Date()
  const jst = new Date(today.getTime() + 9 * 60 * 60 * 1000)

  for (let i = 1; i <= days; i++) {
    const date = new Date(jst)
    date.setDate(date.getDate() - i)
    const dateStr = date.toISOString().slice(0, 10)
    const dayAlerts = await getAlertsForDate(db, dateStr)
    alerts.push(...dayAlerts)
  }

  return alerts
}

// 本日の出勤状況を取得
export async function getTodayStatus(db: D1Database, date: string) {
  const users = await userQueries.findAll(db)

  const clockedIn: Array<{ user: User; clockInTime: string }> = []
  const notClockedIn: User[] = []
  const onLeave: Array<{ user: User; leaveType: string }> = []

  for (const user of users) {
    const attendance = await attendanceQueries.findByUserAndDate(
      db,
      user.id,
      date
    )

    if (attendance?.leave_type && attendance.leave_type !== 'none') {
      onLeave.push({ user, leaveType: attendance.leave_type })
    } else if (attendance?.clock_in) {
      clockedIn.push({ user, clockInTime: attendance.clock_in })
    } else {
      notClockedIn.push(user)
    }
  }

  return { clockedIn, notClockedIn, onLeave }
}
