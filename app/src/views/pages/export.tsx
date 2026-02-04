import type { FC } from 'hono/jsx'
import type { SessionUser } from '../../types'
import { AdminLayout } from '../layouts/admin'
import { getRecentMonths, formatYearMonth } from '../../utils/time'

interface ExportPageProps {
  user: SessionUser
}

export const ExportPage: FC<ExportPageProps> = ({ user }) => {
  const months = getRecentMonths(12)

  return (
    <AdminLayout title="CSVエクスポート" user={user}>
      <div class="export-container">
        <div class="card">
          <div class="card-header">勤怠データのエクスポート</div>
          <div class="card-body">
            <form action="/api/admin/export" method="get">
              <div class="form-group">
                <label class="form-label">対象年月</label>
                <select name="month" class="form-select">
                  {months.map((month) => (
                    <option key={month} value={month}>
                      {formatYearMonth(month)}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" class="btn btn-primary btn-full">
                ダウンロード
              </button>
            </form>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
