import type { FC } from 'hono/jsx'
import type { SessionUser, User, Alert, LeaveType } from '../../types'
import { leaveTypeLabels, alertTypeLabels } from '../../types'
import { AdminLayout } from '../layouts/admin'
import { formatDate } from '../../utils/time'

interface DashboardPageProps {
  user: SessionUser
  date: string
  clockedIn: Array<{ user: User; clockInTime: string }>
  notClockedIn: User[]
  onLeave: Array<{ user: User; leaveType: string }>
  alerts: Alert[]
}

export const DashboardPage: FC<DashboardPageProps> = ({
  user,
  date,
  clockedIn,
  notClockedIn,
  onLeave,
  alerts,
}) => {
  return (
    <AdminLayout title="ダッシュボード" user={user}>
      <div class="flex-between mb-2">
        <h2>{formatDate(date)}</h2>
        <a href="/admin/dashboard" class="btn btn-secondary">
          更新
        </a>
      </div>

      <div class="dashboard-grid">
        <div class="card">
          <div class="card-header">本日の出勤状況</div>
          <div class="card-body">
            <div class="flex gap-2 mb-2">
              <div class="dashboard-stat success">
                <div>
                  <div class="dashboard-stat-value">{clockedIn.length}</div>
                  <div class="dashboard-stat-label">出勤済み</div>
                </div>
              </div>
              <div class="dashboard-stat warning">
                <div>
                  <div class="dashboard-stat-value">{notClockedIn.length}</div>
                  <div class="dashboard-stat-label">未出勤</div>
                </div>
              </div>
              <div class="dashboard-stat info">
                <div>
                  <div class="dashboard-stat-value">{onLeave.length}</div>
                  <div class="dashboard-stat-label">休暇</div>
                </div>
              </div>
            </div>

            <div
              class="collapsible open"
              onclick="this.classList.toggle('open')"
            >
              <div class="collapsible-header">
                出勤済み一覧（{clockedIn.length}名）
              </div>
              <div class="collapsible-content">
                {clockedIn.length === 0 ? (
                  <p class="text-muted">なし</p>
                ) : (
                  <ul>
                    {clockedIn.map(({ user: u, clockInTime }) => (
                      <li key={u.id}>
                        {u.name} {clockInTime}〜
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div class="collapsible" onclick="this.classList.toggle('open')">
              <div class="collapsible-header">
                未出勤一覧（{notClockedIn.length}名）
              </div>
              <div class="collapsible-content">
                {notClockedIn.length === 0 ? (
                  <p class="text-muted">なし</p>
                ) : (
                  <ul>
                    {notClockedIn.map((u) => (
                      <li key={u.id}>{u.name}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div class="collapsible" onclick="this.classList.toggle('open')">
              <div class="collapsible-header">
                休暇一覧（{onLeave.length}名）
              </div>
              <div class="collapsible-content">
                {onLeave.length === 0 ? (
                  <p class="text-muted">なし</p>
                ) : (
                  <ul>
                    {onLeave.map(({ user: u, leaveType }) => (
                      <li key={u.id}>
                        {u.name} - {leaveTypeLabels[leaveType as LeaveType]}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">打刻忘れアラート</div>
          <div class="card-body">
            {alerts.length === 0 ? (
              <p class="text-muted">アラートはありません</p>
            ) : (
              <div class="alert-list">
                {alerts.map((alert, index) => (
                  <a
                    href={`/admin/attendance/${alert.user_id}/${alert.date}`}
                    class="alert-item"
                    key={index}
                  >
                    <div class="alert-item-info">
                      <div class="alert-item-user">{alert.user_name}</div>
                      <div class="alert-item-detail">
                        {formatDate(alert.date)} {alertTypeLabels[alert.type]}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
