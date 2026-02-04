import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { Env, SessionUser } from '../types'
import { userQueries } from '../db/queries'
import {
  getAuth0LoginUrl,
  getAuth0LogoutUrl,
  exchangeCodeForToken,
  verifyTokens,
  generateAuthParams,
} from '../services/auth0'
import { setSession, clearSession, getSession } from '../middleware/session'
import { LoginPage } from '../views/pages/login'

const auth = new Hono<{ Bindings: Env }>()

// Auth認証パラメータ用のCookie名
const AUTH_STATE_COOKIE = 'auth_state'
const AUTH_NONCE_COOKIE = 'auth_nonce'
const AUTH_CODE_VERIFIER_COOKIE = 'auth_code_verifier'
const AUTH_COOKIE_MAX_AGE = 60 * 10 // 10分

// ログインページ表示
auth.get('/login', async (c) => {
  const user = await getSession(c)
  if (user) {
    return c.redirect('/')
  }

  const error = c.req.query('error')
  return c.html(<LoginPage error={error} />)
})

// Auth0ログイン開始
auth.post('/api/auth/login', async (c) => {
  // 認証パラメータを生成（state, nonce, PKCE）
  const { state, nonce, codeVerifier, codeChallenge } = await generateAuthParams()

  // 認証パラメータをCookieに保存
  setCookie(c, AUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE,
  })
  setCookie(c, AUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE,
  })
  setCookie(c, AUTH_CODE_VERIFIER_COOKIE, codeVerifier, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE,
  })

  // Auth0のログインURLにリダイレクト
  const loginUrl = getAuth0LoginUrl(c.env, state, nonce, codeChallenge)

  return c.redirect(loginUrl)
})

// Auth0コールバック
auth.get('/callback', async (c) => {
  const code = c.req.query('code')
  const returnedState = c.req.query('state')
  const error = c.req.query('error')

  // 認証パラメータをCookieから取得
  const storedState = getCookie(c, AUTH_STATE_COOKIE)
  const storedNonce = getCookie(c, AUTH_NONCE_COOKIE)
  const storedCodeVerifier = getCookie(c, AUTH_CODE_VERIFIER_COOKIE)

  // Cookieを削除
  deleteCookie(c, AUTH_STATE_COOKIE, { path: '/' })
  deleteCookie(c, AUTH_NONCE_COOKIE, { path: '/' })
  deleteCookie(c, AUTH_CODE_VERIFIER_COOKIE, { path: '/' })

  if (error) {
    return c.redirect('/login?error=' + encodeURIComponent(error))
  }

  if (!code) {
    return c.redirect('/login?error=' + encodeURIComponent('認可コードがありません'))
  }

  // State検証（CSRF対策）
  if (!storedState || storedState !== returnedState) {
    return c.redirect('/login?error=' + encodeURIComponent('不正なリクエストです'))
  }

  // Nonce, code_verifierの存在確認
  if (!storedNonce || !storedCodeVerifier) {
    return c.redirect('/login?error=' + encodeURIComponent('セッションが無効です'))
  }

  try {
    // 認可コードをトークンに交換（PKCE）
    const { accessToken, idToken } = await exchangeCodeForToken(
      c.env,
      code,
      storedCodeVerifier
    )

    // トークンを検証（署名、issuer、audience、expiration、nonce）
    const { idTokenPayload, role } = await verifyTokens(
      c.env,
      accessToken,
      idToken,
      storedNonce
    )

    // Auth0のユーザーIDでDBからユーザーを検索
    const user = await userQueries.findByAuth0Id(c.env.DB, idTokenPayload.sub)

    if (!user) {
      // ユーザーが見つからない場合はエラー
      return c.redirect('/login?error=' + encodeURIComponent('社員IDまたはパスワードが正しくありません'))
    }

    // セッションを設定（roleはアクセストークンから判断）
    const sessionUser: SessionUser = {
      id: user.id,
      employee_id: user.employee_id,
      name: user.name,
      role, // アクセストークンのpermissionsから判断
      paid_leave_balance: user.paid_leave_balance,
    }
    await setSession(c, sessionUser)

    return c.redirect('/')
  } catch (e) {
    console.error('Auth callback error:', e)
    return c.redirect('/login?error=' + encodeURIComponent('社員IDまたはパスワードが正しくありません'))
  }
})

// ログアウト
auth.post('/api/auth/logout', async (c) => {
  await clearSession(c)

  // Auth0のログアウトURLにリダイレクト
  const url = new URL(c.req.url)
  const returnTo = `${url.protocol}//${url.host}/login`
  const logoutUrl = getAuth0LogoutUrl(c.env, returnTo)

  return c.redirect(logoutUrl)
})

// ログアウト（GETでも対応）
auth.get('/logout', async (c) => {
  await clearSession(c)

  const url = new URL(c.req.url)
  const returnTo = `${url.protocol}//${url.host}/login`
  const logoutUrl = getAuth0LogoutUrl(c.env, returnTo)

  return c.redirect(logoutUrl)
})

export { auth }
