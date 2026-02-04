import { Hono } from 'hono'
import type { Env, SessionUser } from '../types'
import { userQueries } from '../db/queries'
import {
  getAuth0LoginUrl,
  getAuth0LogoutUrl,
  exchangeCodeForToken,
  decodeIdToken,
} from '../services/auth0'
import { setSession, clearSession, getSession } from '../middleware/session'
import { LoginPage } from '../views/pages/login'

const auth = new Hono<{ Bindings: Env }>()

// ログインページ表示
auth.get('/login', (c) => {
  const user = getSession(c)
  if (user) {
    return c.redirect('/')
  }

  const error = c.req.query('error')
  return c.html(<LoginPage error={error} />)
})

// Auth0ログイン開始
auth.post('/api/auth/login', async (c) => {
  // ステートを生成（CSRF対策）
  const state = crypto.randomUUID()

  // Auth0のログインURLにリダイレクト
  const loginUrl = getAuth0LoginUrl(c.env, state)

  return c.redirect(loginUrl)
})

// Auth0コールバック
auth.get('/callback', async (c) => {
  const code = c.req.query('code')
  const error = c.req.query('error')

  if (error || !code) {
    return c.redirect('/login?error=' + encodeURIComponent(error || 'login_failed'))
  }

  try {
    // 認可コードをトークンに交換
    const { idToken } = await exchangeCodeForToken(c.env, code)

    // IDトークンをデコードしてユーザー情報を取得
    const tokenData = decodeIdToken(idToken)

    // Auth0のユーザーIDでDBからユーザーを検索
    const user = await userQueries.findByAuth0Id(c.env.DB, tokenData.sub)

    if (!user) {
      // ユーザーが見つからない場合はエラー
      return c.redirect('/login?error=' + encodeURIComponent('社員IDまたはパスワードが正しくありません'))
    }

    // セッションを設定
    const sessionUser: SessionUser = {
      id: user.id,
      employee_id: user.employee_id,
      name: user.name,
      role: user.role,
      paid_leave_balance: user.paid_leave_balance,
    }
    setSession(c, sessionUser)

    return c.redirect('/')
  } catch (e) {
    console.error('Auth callback error:', e)
    return c.redirect('/login?error=' + encodeURIComponent('社員IDまたはパスワードが正しくありません'))
  }
})

// ログアウト
auth.post('/api/auth/logout', (c) => {
  clearSession(c)

  // Auth0のログアウトURLにリダイレクト
  const url = new URL(c.req.url)
  const returnTo = `${url.protocol}//${url.host}/login`
  const logoutUrl = getAuth0LogoutUrl(c.env, returnTo)

  return c.redirect(logoutUrl)
})

// ログアウト（GETでも対応）
auth.get('/logout', (c) => {
  clearSession(c)

  const url = new URL(c.req.url)
  const returnTo = `${url.protocol}//${url.host}/login`
  const logoutUrl = getAuth0LogoutUrl(c.env, returnTo)

  return c.redirect(logoutUrl)
})

export { auth }
