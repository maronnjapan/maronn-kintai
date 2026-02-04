import type { FC } from 'hono/jsx'
import type { SessionUser, User } from '../../types'
import { AdminLayout } from '../layouts/admin'
import { Modal } from '../components/Modal'
import { Toast } from '../components/Toast'

interface UsersPageProps {
  user: SessionUser
  users: User[]
  searchQuery?: string
  message?: string
  messageType?: 'success' | 'error'
  showPasswordModal?: boolean
  passwordInfo?: {
    employeeId: string
    name: string
    password: string
  }
}

export const UsersPage: FC<UsersPageProps> = ({
  user,
  users,
  searchQuery,
  message,
  messageType,
  showPasswordModal,
  passwordInfo,
}) => {
  return (
    <AdminLayout title="ユーザー管理" user={user}>
      <div class="flex-between mb-2">
        <div class="search-box">
          <form action="/admin/users" method="get" class="flex gap-1">
            <input
              type="text"
              name="q"
              class="form-input"
              placeholder="社員ID・氏名で検索"
              value={searchQuery || ''}
            />
            <button type="submit" class="btn btn-secondary">
              検索
            </button>
          </form>
        </div>
        <button
          type="button"
          class="btn btn-primary"
          onclick="openModal('create-user-modal')"
        >
          + 新規ユーザー招待
        </button>
      </div>

      <div class="card">
        <div class="card-body" style="overflow-x: auto;">
          <table class="user-table">
            <thead>
              <tr>
                <th>社員ID</th>
                <th>氏名</th>
                <th>権限</th>
                <th>有給残</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.employee_id}</td>
                  <td>{u.name}</td>
                  <td>{u.role === 'admin' ? '管理者' : '一般'}</td>
                  <td>{u.paid_leave_balance}日</td>
                  <td>
                    <div class="user-table-actions">
                      <button
                        type="button"
                        class="btn btn-secondary"
                        onclick={`openEditModal('${u.id}', '${u.employee_id}', '${u.name}', '${u.role}', ${u.paid_leave_balance})`}
                      >
                        編集
                      </button>
                      <button
                        type="button"
                        class="btn btn-secondary"
                        onclick={`openResetModal('${u.id}', '${u.employee_id}', '${u.name}')`}
                      >
                        PWリセット
                      </button>
                      <button
                        type="button"
                        class="btn btn-danger"
                        onclick={`openDeleteModal('${u.id}', '${u.employee_id}', '${u.name}')`}
                      >
                        削除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 新規ユーザー作成モーダル */}
      <Modal id="create-user-modal" title="新規ユーザー招待">
        <form action="/api/admin/users" method="post">
          <div class="form-group">
            <label class="form-label">社員ID</label>
            <input
              type="text"
              name="employee_id"
              class="form-input"
              required
              placeholder="例: 00001"
            />
          </div>
          <div class="form-group">
            <label class="form-label">氏名</label>
            <input
              type="text"
              name="name"
              class="form-input"
              required
              placeholder="例: 田中太郎"
            />
          </div>
          <div class="form-group">
            <label class="form-label">権限</label>
            <div class="radio-group">
              <label class="radio-label">
                <input type="radio" name="role" value="employee" checked />
                一般
              </label>
              <label class="radio-label">
                <input type="radio" name="role" value="admin" />
                管理者
              </label>
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-full">
            登録
          </button>
        </form>
      </Modal>

      {/* 編集モーダル */}
      <Modal id="edit-user-modal" title="ユーザー編集">
        <form action="/api/admin/users/update" method="post">
          <input type="hidden" name="id" id="edit-user-id" />
          <div class="form-group">
            <label class="form-label">社員ID</label>
            <input
              type="text"
              id="edit-employee-id"
              class="form-input"
              disabled
            />
          </div>
          <div class="form-group">
            <label class="form-label">氏名</label>
            <input
              type="text"
              name="name"
              id="edit-name"
              class="form-input"
              required
            />
          </div>
          <div class="form-group">
            <label class="form-label">権限</label>
            <div class="radio-group">
              <label class="radio-label">
                <input
                  type="radio"
                  name="role"
                  value="employee"
                  id="edit-role-employee"
                />
                一般
              </label>
              <label class="radio-label">
                <input
                  type="radio"
                  name="role"
                  value="admin"
                  id="edit-role-admin"
                />
                管理者
              </label>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">有給残日数</label>
            <input
              type="number"
              name="paid_leave_balance"
              id="edit-paid-leave"
              class="form-input"
              step="0.5"
              min="0"
            />
          </div>
          <button type="submit" class="btn btn-primary btn-full">
            保存
          </button>
        </form>
      </Modal>

      {/* パスワードリセット確認モーダル */}
      <Modal id="reset-password-modal" title="パスワードリセット">
        <form action="/api/admin/users/reset-password" method="post">
          <input type="hidden" name="id" id="reset-user-id" />
          <p class="mb-2">
            <span id="reset-user-name"></span>（<span id="reset-employee-id"></span>
            ）のパスワードをリセットしますか？
          </p>
          <div class="flex gap-1">
            <button
              type="button"
              class="btn btn-secondary"
              onclick="closeModal('reset-password-modal')"
            >
              キャンセル
            </button>
            <button type="submit" class="btn btn-primary">
              リセット
            </button>
          </div>
        </form>
      </Modal>

      {/* 削除確認モーダル */}
      <Modal id="delete-user-modal" title="ユーザー削除">
        <form action="/api/admin/users/delete" method="post">
          <input type="hidden" name="id" id="delete-user-id" />
          <p class="mb-1">
            <span id="delete-user-name"></span>（<span id="delete-employee-id"></span>
            ）を削除しますか？
          </p>
          <p class="text-small text-muted mb-2">
            ※この操作は取り消せません
            <br />
            ※勤怠データも削除されます
          </p>
          <div class="flex gap-1">
            <button
              type="button"
              class="btn btn-secondary"
              onclick="closeModal('delete-user-modal')"
            >
              キャンセル
            </button>
            <button type="submit" class="btn btn-danger">
              削除
            </button>
          </div>
        </form>
      </Modal>

      {/* パスワード表示モーダル */}
      {showPasswordModal && passwordInfo && (
        <div class="modal open" id="password-result-modal">
          <div
            class="modal-backdrop"
            onclick="closeModal('password-result-modal')"
          ></div>
          <div class="modal-content">
            <div class="modal-header">
              <h2 class="modal-title">
                {message?.includes('登録') ? 'ユーザーを登録しました' : 'パスワードをリセットしました'}
              </h2>
              <button
                class="modal-close"
                onclick="closeModal('password-result-modal')"
                type="button"
              >
                x
              </button>
            </div>
            <div class="modal-body">
              <p class="mb-1">社員ID: {passwordInfo.employeeId}</p>
              <p class="mb-2">氏名: {passwordInfo.name}</p>
              <div class="form-group">
                <label class="form-label">
                  {message?.includes('登録') ? '初期パスワード' : '一時パスワード'}
                </label>
                <div class="copy-container">
                  <div class="password-display" id="password-value">
                    {passwordInfo.password}
                  </div>
                  <button
                    type="button"
                    class="copy-btn"
                    onclick="copyPassword()"
                    title="コピー"
                  >
                    📋
                  </button>
                </div>
              </div>
              <p class="text-small text-muted mb-2">
                ※このパスワードは再表示できません
                <br />
                ※次回ログイン時に変更が必要です
              </p>
              <button
                type="button"
                class="btn btn-primary btn-full"
                onclick="closeModal('password-result-modal'); window.location.href='/admin/users'"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}

      {message && !showPasswordModal && (
        <Toast message={message} type={messageType || 'success'} />
      )}

      <script
        dangerouslySetInnerHTML={{
          __html: `
        function openEditModal(id, employeeId, name, role, paidLeave) {
          document.getElementById('edit-user-id').value = id;
          document.getElementById('edit-employee-id').value = employeeId;
          document.getElementById('edit-name').value = name;
          document.getElementById('edit-paid-leave').value = paidLeave;
          if (role === 'admin') {
            document.getElementById('edit-role-admin').checked = true;
          } else {
            document.getElementById('edit-role-employee').checked = true;
          }
          openModal('edit-user-modal');
        }

        function openResetModal(id, employeeId, name) {
          document.getElementById('reset-user-id').value = id;
          document.getElementById('reset-employee-id').textContent = employeeId;
          document.getElementById('reset-user-name').textContent = name;
          openModal('reset-password-modal');
        }

        function openDeleteModal(id, employeeId, name) {
          document.getElementById('delete-user-id').value = id;
          document.getElementById('delete-employee-id').textContent = employeeId;
          document.getElementById('delete-user-name').textContent = name;
          openModal('delete-user-modal');
        }

        function copyPassword() {
          var password = document.getElementById('password-value').textContent;
          navigator.clipboard.writeText(password).then(function() {
            showToast('コピーしました', 'success');
          });
        }
      `,
        }}
      />
    </AdminLayout>
  )
}
