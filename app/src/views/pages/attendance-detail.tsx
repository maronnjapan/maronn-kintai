import type { FC } from 'hono/jsx'
import type {
  SessionUser,
  AttendanceWithBreaks,
  LeaveType,
  AttendanceModification,
} from '../../types'
import { leaveTypeLabels } from '../../types'
import { EmployeeLayout } from '../layouts/employee'
import {
  formatDateFull,
  calculateActualWorkMinutes,
  minutesToJapaneseFormat,
  isCurrentMonth,
} from '../../utils/time'
import { Toast } from '../components/Toast'

interface AttendanceDetailPageProps {
  user: SessionUser
  date: string
  attendance: AttendanceWithBreaks | null
  modifications: (AttendanceModification & { modifier_name?: string })[]
  canEdit: boolean
  message?: string
  messageType?: 'success' | 'error'
}

export const AttendanceDetailPage: FC<AttendanceDetailPageProps> = ({
  user,
  date,
  attendance,
  modifications,
  canEdit,
  message,
  messageType,
}) => {
  const yearMonth = date.slice(0, 7)
  const { workMinutes, breakMinutes } = attendance
    ? calculateActualWorkMinutes(
        attendance.clock_in,
        attendance.clock_out,
        attendance.breaks,
        attendance.leave_type
      )
    : { workMinutes: 0, breakMinutes: 0 }

  return (
    <EmployeeLayout title="勤怠詳細" user={user}>
      <div class="detail-header">
        <a href={`/attendance?month=${yearMonth}`} class="detail-back">
          {'<'}
        </a>
        <span class="detail-date">{formatDateFull(date)}</span>
      </div>

      <form
        action={`/api/attendance/${date}`}
        method="post"
        id="attendance-form"
      >
        <div class="detail-section">
          <label class="form-label">休暇区分</label>
          <select
            name="leave_type"
            class="form-select"
            disabled={!canEdit}
            onchange="toggleLeaveDetail(this.value)"
          >
            {Object.entries(leaveTypeLabels).map(([value, label]) => (
              <option
                key={value}
                value={value}
                selected={attendance?.leave_type === value}
              >
                {label}
              </option>
            ))}
          </select>
        </div>

        <div
          class="detail-section"
          id="leave-detail-section"
          style={attendance?.leave_type !== 'other' ? 'display: none;' : ''}
        >
          <label class="form-label">休暇詳細（必須）</label>
          <input
            type="text"
            name="leave_detail"
            class="form-input"
            value={attendance?.leave_detail || ''}
            disabled={!canEdit}
            placeholder="休暇の詳細を入力"
          />
        </div>

        <div class="detail-section">
          <label class="form-label">出勤時刻</label>
          <input
            type="time"
            name="clock_in"
            class="form-input"
            value={attendance?.clock_in || ''}
            disabled={!canEdit}
          />
        </div>

        <div class="detail-section">
          <label class="form-label">退勤時刻</label>
          <input
            type="time"
            name="clock_out"
            class="form-input"
            value={attendance?.clock_out || ''}
            disabled={!canEdit}
          />
        </div>

        <div class="detail-section">
          <label class="form-label">中抜け</label>
          <div class="break-list" id="break-list">
            {attendance?.breaks.map((b, index) => (
              <div class="break-item" key={index}>
                <input
                  type="time"
                  name={`breaks[${index}][start]`}
                  class="form-input"
                  value={b.break_start}
                  disabled={!canEdit}
                />
                <span>〜</span>
                <input
                  type="time"
                  name={`breaks[${index}][end]`}
                  class="form-input"
                  value={b.break_end || ''}
                  disabled={!canEdit}
                />
                {canEdit && (
                  <button
                    type="button"
                    class="break-remove"
                    onclick="removeBreak(this)"
                  >
                    x
                  </button>
                )}
              </div>
            ))}
          </div>
          {canEdit && (
            <div class="break-add" onclick="addBreak()">
              + 中抜けを追加
            </div>
          )}
        </div>

        <div class="detail-summary">
          <div class="detail-summary-row">
            <span>実労働時間</span>
            <span>{workMinutes > 0 ? minutesToJapaneseFormat(workMinutes) : '-'}</span>
          </div>
          <div class="detail-summary-row">
            <span>休憩控除</span>
            <span>{breakMinutes > 0 ? minutesToJapaneseFormat(breakMinutes) : '-'}</span>
          </div>
        </div>

        {modifications.length > 0 && (
          <div class="detail-section">
            <div
              class="accordion"
              onclick="this.classList.toggle('open')"
            >
              <div class="accordion-header">
                修正履歴（{modifications.length}件）
              </div>
              <div class="accordion-content">
                <div class="modification-list">
                  {modifications.map((mod, index) => (
                    <div class="modification-item" key={index}>
                      <div class="modification-item-header">
                        {new Date(mod.modified_at).toLocaleString('ja-JP')}{' '}
                        {mod.modifier_name || ''}
                      </div>
                      <div class="modification-item-change">
                        {mod.field_name}: {mod.old_value || 'なし'} →{' '}
                        {mod.new_value || 'なし'}
                      </div>
                      <div class="modification-item-reason">
                        理由: {mod.reason}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <div class="detail-section">
          <label class="form-label">修正理由（時刻変更時は必須）</label>
          <textarea
            name="reason"
            class="form-textarea"
            placeholder="修正理由を入力"
            disabled={!canEdit}
          ></textarea>
        </div>

        <button
          type="submit"
          class="btn btn-primary btn-full"
          disabled={!canEdit}
        >
          保存
        </button>

        {!canEdit && (
          <p class="text-center text-muted text-small mt-2">
            過去月の勤怠は編集できません
          </p>
        )}
      </form>

      {message && <Toast message={message} type={messageType || 'success'} />}

      <script
        dangerouslySetInnerHTML={{
          __html: `
        var breakIndex = ${attendance?.breaks.length || 0};

        function toggleLeaveDetail(value) {
          var section = document.getElementById('leave-detail-section');
          section.style.display = value === 'other' ? '' : 'none';
        }

        function addBreak() {
          var list = document.getElementById('break-list');
          var item = document.createElement('div');
          item.className = 'break-item';
          item.innerHTML = '<input type="time" name="breaks[' + breakIndex + '][start]" class="form-input" />' +
            '<span>〜</span>' +
            '<input type="time" name="breaks[' + breakIndex + '][end]" class="form-input" />' +
            '<button type="button" class="break-remove" onclick="removeBreak(this)">x</button>';
          list.appendChild(item);
          breakIndex++;
        }

        function removeBreak(btn) {
          btn.parentElement.remove();
        }
      `,
        }}
      />
    </EmployeeLayout>
  )
}
