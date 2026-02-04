import { Hono } from 'hono'
import type { Env, SessionUser } from './types'
import { css } from './styles'
import { auth } from './routes/auth'
import { attendance } from './routes/attendance'
import { admin } from './routes/admin'

type Variables = {
  user: SessionUser
}

const app = new Hono<{ Bindings: Env; Variables: Variables }>()

// CSS配信
app.get('/styles.css', (c) => {
  return c.text(css, 200, { 'Content-Type': 'text/css' })
})

// 認証関連ルート
app.route('/', auth)

// 打刻・勤怠関連ルート（認証必須）
app.route('/', attendance)

// 管理者関連ルート（認証+管理者権限必須）
app.route('/', admin)

export default app
