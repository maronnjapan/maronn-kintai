import type { FC } from 'hono/jsx'
import type { SessionUser, AttendanceWithBreaks, User, LeaveType } from '../../types'
import { leaveTypeLabels } from '../../types'
import { AdminLayout } from '../layouts/admin'
import { formatDate, calculateActualWorkMinutes, minutesToHourMinute } from '../../utils/time'

interface AllAttendancePageProps {
  user: SessionUser
  date: string
  attendances: (AttendanceWithBreaks & { user: User })[]
  allUsers: User[]
}

export const AllAttendancePage: FC<AllAttendancePageProps> = ({
  user,
  date,
  attendances,
  allUsers,
}) => {
  // ユーザーごとの勤怠マップを作成
  const attendanceMap = new Map(attendances.map((a) => [a.user_id, a]))

  // ステータスを判定
  const getStatus = (attendance: AttendanceWithBreaks | undefined, u: User) => {
    if (!attendance) {
      return { text: '未打刻', class: 'alert' }
    }
    if (attendance.leave_type !== 'none') {
      return { text: leaveTypeLabels[attendance.leave_type], class: 'leave' }
    }
    if (attendance.clock_in && attendance.clock_out) {
      return { text: '正常', class: 'normal' }
    }
    if (attendance.clock_in && !attendance.clock_out) {
      return { text: '退勤待ち', class: 'waiting' }
    }
    return { text: '未打刻', class: 'alert' }
  }

  return (
    <AdminLayout title="全従業員勤怠" user={user}>
      <div class="date-picker mb-2">
        <label>日付:</label>
        <input
          type="date"
          value={date}
          class="form-input"
          style="width: auto;"
          onchange={`window.location.href='/admin/attendance?date=' + this.value`}
        />
      </div>

      <div class="card">
        <div class="card-body" style="overflow-x: auto;">
          <table class="attendance-table">
            <thead>
              <tr>
                <th>社員ID</th>
                <th>氏名</th>
                <th>出勤</th>
                <th>退勤</th>
                <th>実働</th>
                <th>状態</th>
              </tr>
            </thead>
            <tbody>
              {allUsers.map((u) => {
                const attendance = attendanceMap.get(u.id)
                const status = getStatus(attendance, u)

                const { workMinutes } = attendance
                  ? calculateActualWorkMinutes(
                      attendance.clock_in,
                      attendance.clock_out,
                      attendance.breaks,
                      attendance.leave_type
                    )
                  : { workMinutes: 0 }

                return (
                  <tr
                    key={u.id}
                    class={status.class === 'alert' ? 'alert' : ''}
                    style="cursor: pointer;"
                    onclick={`window.location.href='/admin/attendance/${u.id}/${date}'`}
                  >
                    <td>{u.employee_id}</td>
                    <td>{u.name}</td>
                    <td>{attendance?.clock_in || '-'}</td>
                    <td>{attendance?.clock_out || '-'}</td>
                    <td>
                      {workMinutes > 0 ? minutesToHourMinute(workMinutes) : '-'}
                    </td>
                    <td>
                      <span class={`status-badge ${status.class}`}>
                        {status.text}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  )
}
