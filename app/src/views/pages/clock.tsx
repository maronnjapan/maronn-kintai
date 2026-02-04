import type { FC } from 'hono/jsx'
import type { SessionUser, AttendanceWithBreaks, ClockStatus } from '../../types'
import { EmployeeLayout } from '../layouts/employee'
import { formatDateFull } from '../../utils/time'
import { Toast } from '../components/Toast'
import { SpinnerOverlay } from '../components/Spinner'

interface ClockPageProps {
  user: SessionUser
  date: string
  currentTime: string
  status: ClockStatus
  attendance: AttendanceWithBreaks | null
  message?: string
  messageType?: 'success' | 'error'
}

export const ClockPage: FC<ClockPageProps> = ({
  user,
  date,
  currentTime,
  status,
  attendance,
  message,
  messageType,
}) => {
  const getStatusText = () => {
    switch (status) {
      case 'not_clocked_in':
        return '未出勤'
      case 'clocked_in':
        return `出勤済み（${attendance?.clock_in}〜）`
      case 'on_break':
        const currentBreak = attendance?.breaks.find((b) => !b.break_end)
        return `中抜け中（${currentBreak?.break_start}〜）`
      case 'clocked_out':
        return `退勤済み（${attendance?.clock_in}〜${attendance?.clock_out}）`
      default:
        return ''
    }
  }

  return (
    <EmployeeLayout title="打刻" user={user}>
      <div class="clock-container">
        <div class="clock-date">{formatDateFull(date)}</div>
        <div
          class="clock-time"
          id="current-time"
          hx-get="/api/attendance/current-time"
          hx-trigger="every 60s"
          hx-swap="innerHTML"
        >
          {currentTime}
        </div>

        <div id="clock-area">
          <div class="clock-buttons" id="clock-buttons">
            <ClockButtons status={status} />
          </div>

          <div class="clock-status" id="clock-status">
            <div class="clock-status-label">ステータス</div>
            <div class="clock-status-value">{getStatusText()}</div>
          </div>

          <div class="accordion" id="break-accordion">
            {status !== 'not_clocked_in' && (
              <>
                <div
                  class="accordion-header"
                  onclick="this.parentElement.classList.toggle('open')"
                >
                  中抜け
                </div>
                <div class="accordion-content">
                  <div class="clock-buttons">
                    <button
                      class="btn btn-secondary clock-btn"
                      hx-post="/api/attendance/break-start"
                      hx-target="#clock-area"
                      hx-swap="innerHTML"
                      disabled={status === 'on_break' || status === 'clocked_out'}
                    >
                      中抜け開始
                    </button>
                    <button
                      class="btn btn-secondary clock-btn"
                      hx-post="/api/attendance/break-end"
                      hx-target="#clock-area"
                      hx-swap="innerHTML"
                      disabled={status !== 'on_break'}
                    >
                      中抜け終了
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <TodayRecord attendance={attendance} />
        </div>
      </div>

      {message && <Toast message={message} type={messageType || 'success'} />}
      <SpinnerOverlay />
    </EmployeeLayout>
  )
}

interface ClockButtonsProps {
  status: ClockStatus
}

export const ClockButtons: FC<ClockButtonsProps> = ({ status }) => {
  return (
    <>
      <button
        class="btn btn-primary clock-btn"
        hx-post="/api/attendance/clock-in"
        hx-target="#clock-area"
        hx-swap="innerHTML"
        hx-indicator=".spinner-overlay"
        disabled={status === 'on_break'}
      >
        出勤
      </button>
      <button
        class="btn btn-success clock-btn"
        hx-post="/api/attendance/clock-out"
        hx-target="#clock-area"
        hx-swap="innerHTML"
        hx-indicator=".spinner-overlay"
        disabled={status === 'not_clocked_in' || status === 'on_break'}
      >
        退勤
      </button>
    </>
  )
}

interface TodayRecordProps {
  attendance: AttendanceWithBreaks | null
}

export const TodayRecord: FC<TodayRecordProps> = ({ attendance }) => {
  if (!attendance) {
    return (
      <div class="today-record">
        <div class="today-record-title">本日の記録</div>
        <div class="text-muted">まだ打刻がありません</div>
      </div>
    )
  }

  return (
    <div class="today-record">
      <div class="today-record-title">本日の記録</div>
      <div class="today-record-item">
        <span>出勤</span>
        <span>{attendance.clock_in || '-'}</span>
      </div>
      <div class="today-record-item">
        <span>退勤</span>
        <span>{attendance.clock_out || '（退勤待ち）'}</span>
      </div>
      {attendance.breaks.length > 0 && (
        <div class="today-record-item">
          <span>中抜け</span>
          <span>
            {attendance.breaks.map((b, i) => (
              <span key={i}>
                {b.break_start}〜{b.break_end || ''}
                {i < attendance.breaks.length - 1 && '、'}
              </span>
            ))}
          </span>
        </div>
      )}
    </div>
  )
}

// 打刻エリア全体（htmx更新用）
export const ClockArea: FC<ClockPageProps> = (props) => {
  const { status, attendance, message, messageType } = props

  const getStatusText = () => {
    switch (status) {
      case 'not_clocked_in':
        return '未出勤'
      case 'clocked_in':
        return `出勤済み（${attendance?.clock_in}〜）`
      case 'on_break':
        const currentBreak = attendance?.breaks.find((b) => !b.break_end)
        return `中抜け中（${currentBreak?.break_start}〜）`
      case 'clocked_out':
        return `退勤済み（${attendance?.clock_in}〜${attendance?.clock_out}）`
      default:
        return ''
    }
  }

  return (
    <>
      <div class="clock-buttons" id="clock-buttons">
        <ClockButtons status={status} />
      </div>

      <div class="clock-status" id="clock-status">
        <div class="clock-status-label">ステータス</div>
        <div class="clock-status-value">{getStatusText()}</div>
      </div>

      <div class="accordion" id="break-accordion">
        {status !== 'not_clocked_in' && (
          <>
            <div
              class="accordion-header"
              onclick="this.parentElement.classList.toggle('open')"
            >
              中抜け
            </div>
            <div class="accordion-content">
              <div class="clock-buttons">
                <button
                  class="btn btn-secondary clock-btn"
                  hx-post="/api/attendance/break-start"
                  hx-target="#clock-area"
                  hx-swap="innerHTML"
                  disabled={status === 'on_break' || status === 'clocked_out'}
                >
                  中抜け開始
                </button>
                <button
                  class="btn btn-secondary clock-btn"
                  hx-post="/api/attendance/break-end"
                  hx-target="#clock-area"
                  hx-swap="innerHTML"
                  disabled={status !== 'on_break'}
                >
                  中抜け終了
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <TodayRecord attendance={attendance} />

      {message && <Toast message={message} type={messageType || 'success'} />}
    </>
  )
}
