import type { FC } from 'hono/jsx'
import { BaseLayout } from '../layouts/base'

interface LoginPageProps {
  error?: string | null
}

export const LoginPage: FC<LoginPageProps> = ({ error }) => {
  return (
    <BaseLayout title="ログイン - 勤怠管理">
      <div class="login-container">
        <div class="login-box">
          <h1 class="login-title">勤怠管理システム</h1>

          {error && <div class="login-error">{error}</div>}

          <form action="/api/auth/login" method="post">
            <button type="submit" class="btn btn-primary btn-full btn-large">
              ログイン
            </button>
          </form>

          <p class="text-center text-muted text-small mt-2">
            パスワードを忘れた場合は管理者にお問い合わせください
          </p>
        </div>
      </div>
    </BaseLayout>
  )
}
