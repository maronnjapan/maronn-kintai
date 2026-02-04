import type { Context, Next } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { SessionUser, Env } from '../types'

const SESSION_COOKIE_NAME = 'kintai_session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7日間

// セッションデータをエンコード
function encodeSession(user: SessionUser, secret: string): string {
  const data = JSON.stringify(user)
  const encoded = btoa(encodeURIComponent(data))
  // 簡易的な署名（本番環境ではJWTを使用することを推奨）
  const signature = btoa(secret + encoded).slice(0, 32)
  return `${encoded}.${signature}`
}

// セッションデータをデコード
function decodeSession(value: string, secret: string): SessionUser | null {
  try {
    const [encoded, signature] = value.split('.')
    const expectedSignature = btoa(secret + encoded).slice(0, 32)
    if (signature !== expectedSignature) {
      return null
    }
    const data = decodeURIComponent(atob(encoded))
    return JSON.parse(data)
  } catch {
    return null
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyContext = Context<any, any, any>

// セッションを設定
export function setSession(c: AnyContext, user: SessionUser): void {
  const secret = c.env.SESSION_SECRET || 'default-secret-change-me'
  const value = encodeSession(user, secret)

  setCookie(c, SESSION_COOKIE_NAME, value, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

// セッションを取得
export function getSession(c: AnyContext): SessionUser | null {
  const value = getCookie(c, SESSION_COOKIE_NAME)
  if (!value) return null

  const secret = c.env.SESSION_SECRET || 'default-secret-change-me'
  return decodeSession(value, secret)
}

// セッションを破棄
export function clearSession(c: AnyContext): void {
  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: '/',
  })
}

// 認証ミドルウェア
export async function authMiddleware(
  c: Context<{ Bindings: Env; Variables: { user: SessionUser } }>,
  next: Next
): Promise<Response | void> {
  const user = getSession(c)

  if (!user) {
    // 認証が必要なページへのアクセス時はログイン画面にリダイレクト
    const url = new URL(c.req.url)
    if (url.pathname.startsWith('/api/')) {
      return c.json({ error: 'Unauthorized' }, 401)
    }
    return c.redirect('/login')
  }

  c.set('user', user)
  await next()
}

// 管理者権限チェックミドルウェア
export async function adminMiddleware(
  c: Context<{ Bindings: Env; Variables: { user: SessionUser } }>,
  next: Next
): Promise<Response | void> {
  const user = c.get('user')

  if (!user || user.role !== 'admin') {
    const url = new URL(c.req.url)
    if (url.pathname.startsWith('/api/')) {
      return c.json({ error: 'Forbidden' }, 403)
    }
    return c.redirect('/')
  }

  await next()
}
