import type { FC } from 'hono/jsx'
import type { SessionUser, AttendanceWithBreaks } from '../../types'
import { leaveTypeLabels } from '../../types'
import { EmployeeLayout } from '../layouts/employee'
import {
  formatDate,
  formatYearMonth,
  getMonthDates,
  isFutureDate,
  calculateActualWorkMinutes,
  minutesToHourMinute,
  getRecentMonths,
} from '../../utils/time'

interface AttendanceListPageProps {
  user: SessionUser
  yearMonth: string
  attendances: AttendanceWithBreaks[]
}

export const AttendanceListPage: FC<AttendanceListPageProps> = ({
  user,
  yearMonth,
  attendances,
}) => {
  const recentMonths = getRecentMonths(12)
  const canGoBack = recentMonths.includes(getPreviousMonth(yearMonth))
  const canGoForward = getPreviousMonth(getNextMonth(yearMonth)) !== yearMonth || !isFutureMonth(getNextMonth(yearMonth))

  // 月の全日付を取得して、勤怠データとマージ
  const monthDates = getMonthDates(yearMonth)
  const attendanceMap = new Map(attendances.map((a) => [a.date, a]))

  return (
    <EmployeeLayout title="勤怠一覧" user={user}>
      <div class="paid-leave-info">
        <span class="paid-leave-label">有給残</span>
        <span class="paid-leave-value">{user.paid_leave_balance}日</span>
      </div>

      <div class="month-nav">
        <a
          href={canGoBack ? `/attendance?month=${getPreviousMonth(yearMonth)}` : '#'}
          class={`month-nav-btn ${!canGoBack ? 'disabled' : ''}`}
          style={!canGoBack ? 'pointer-events: none;' : ''}
        >
          {'<'}
        </a>
        <span class="month-nav-current">{formatYearMonth(yearMonth)}</span>
        <a
          href={canGoForward ? `/attendance?month=${getNextMonth(yearMonth)}` : '#'}
          class={`month-nav-btn ${!canGoForward ? 'disabled' : ''}`}
          style={!canGoForward ? 'pointer-events: none;' : ''}
        >
          {'>'}
        </a>
      </div>

      <div class="attendance-list">
        {monthDates.reverse().map((date) => {
          const attendance = attendanceMap.get(date)
          const isFuture = isFutureDate(date)

          return (
            <AttendanceCard
              key={date}
              date={date}
              attendance={attendance || null}
              isFuture={isFuture}
            />
          )
        })}
      </div>
    </EmployeeLayout>
  )
}

interface AttendanceCardProps {
  date: string
  attendance: AttendanceWithBreaks | null
  isFuture: boolean
}

const AttendanceCard: FC<AttendanceCardProps> = ({
  date,
  attendance,
  isFuture,
}) => {
  const hasModification = attendance?.modifications && attendance.modifications.length > 0
  const isAlert = !isFuture && !attendance?.leave_type && attendance?.leave_type !== 'full_day' && (
    (!attendance?.clock_in && !attendance?.clock_out) ||
    (attendance?.clock_in && !attendance?.clock_out) ||
    (attendance?.clock_out && !attendance?.clock_in)
  )

  const getTimeDisplay = () => {
    if (!attendance) return '-'
    if (attendance.leave_type === 'full_day') {
      return leaveTypeLabels[attendance.leave_type]
    }

    const parts: string[] = []
    if (attendance.leave_type !== 'none') {
      parts.push(leaveTypeLabels[attendance.leave_type])
    }
    if (attendance.clock_in || attendance.clock_out) {
      parts.push(`${attendance.clock_in || '-'} - ${attendance.clock_out || '-'}`)
    }
    return parts.join(' ') || '-'
  }

  const getWorkTime = () => {
    if (!attendance || !attendance.clock_in || !attendance.clock_out) {
      return null
    }
    const { workMinutes } = calculateActualWorkMinutes(
      attendance.clock_in,
      attendance.clock_out,
      attendance.breaks,
      attendance.leave_type
    )
    return minutesToHourMinute(workMinutes)
  }

  const workTime = getWorkTime()

  if (isFuture) {
    return (
      <div class="attendance-card future">
        <div class="attendance-card-header">
          <span class="attendance-card-date">{formatDate(date)}</span>
        </div>
        <div class="attendance-card-body">
          <div class="attendance-card-time">-</div>
        </div>
      </div>
    )
  }

  return (
    <a href={`/attendance/${date}`} class="attendance-card">
      <div class="attendance-card-header">
        <span class="attendance-card-date">{formatDate(date)}</span>
        <span class="attendance-card-badges">
          {hasModification && (
            <span class="attendance-card-badge modified">修正</span>
          )}
          {isAlert && <span class="attendance-card-badge alert">!</span>}
        </span>
      </div>
      <div class="attendance-card-body">
        <div class="attendance-card-time">{getTimeDisplay()}</div>
        {workTime && (
          <div class="text-small text-muted">実働 {workTime}</div>
        )}
        {attendance?.breaks && attendance.breaks.length > 0 && (
          <div class="text-small text-muted">
            中抜け:{' '}
            {attendance.breaks
              .map((b) => `${b.break_start}-${b.break_end || ''}`)
              .join(', ')}
          </div>
        )}
      </div>
    </a>
  )
}

// ユーティリティ関数
function getPreviousMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number)
  const date = new Date(year, month - 2, 1)
  const newYear = date.getFullYear()
  const newMonth = (date.getMonth() + 1).toString().padStart(2, '0')
  return `${newYear}-${newMonth}`
}

function getNextMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number)
  const date = new Date(year, month, 1)
  const newYear = date.getFullYear()
  const newMonth = (date.getMonth() + 1).toString().padStart(2, '0')
  return `${newYear}-${newMonth}`
}

function isFutureMonth(yearMonth: string): boolean {
  const now = new Date()
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  const currentYearMonth = jst.toISOString().slice(0, 7)
  return yearMonth > currentYearMonth
}
