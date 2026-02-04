import type { FC } from 'hono/jsx'
import type { SessionUser } from '../../types'

interface MenuProps {
  user: SessionUser
}

export const Menu: FC<MenuProps> = ({ user }) => {
  const isAdmin = user.role === 'admin'

  return (
    <div class="menu-container">
      <button
        class="menu-toggle"
        onclick="document.getElementById('menu-drawer').classList.toggle('open')"
        type="button"
        aria-label="メニューを開く"
      >
        <span class="menu-icon"></span>
      </button>

      <div class="menu-drawer" id="menu-drawer">
        <div class="menu-header">
          <div class="menu-user-info">
            <div class="menu-user-name">{user.name}</div>
            <div class="menu-user-id">社員ID: {user.employee_id}</div>
            <div class="menu-paid-leave">有給残: {user.paid_leave_balance}日</div>
          </div>
          <button
            class="menu-close"
            onclick="document.getElementById('menu-drawer').classList.remove('open')"
            type="button"
            aria-label="メニューを閉じる"
          >
            x
          </button>
        </div>

        <nav class="menu-nav">
          <div class="menu-section">
            <a href="/" class="menu-item">打刻</a>
            <a href="/attendance" class="menu-item">勤怠一覧</a>
            <a href="/logout" class="menu-item">ログアウト</a>
          </div>

          {isAdmin && (
            <div class="menu-section">
              <div class="menu-section-title">管理者メニュー</div>
              <a href="/admin/dashboard" class="menu-item">ダッシュボード</a>
              <a href="/admin/users" class="menu-item">ユーザー管理</a>
              <a href="/admin/attendance" class="menu-item">全従業員勤怠</a>
              <a href="/admin/export" class="menu-item">CSVエクスポート</a>
            </div>
          )}
        </nav>
      </div>

      <div
        class="menu-overlay"
        onclick="document.getElementById('menu-drawer').classList.remove('open')"
      ></div>
    </div>
  )
}

// メニューのスクリプト
export const menuScript = `
<script>
// ESCキーでメニューを閉じる
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    document.getElementById('menu-drawer')?.classList.remove('open');
  }
});
</script>
`
