import type { Context, Next } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { SessionUser, Env } from '../types'

const SESSION_COOKIE_NAME = 'kintai_session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7日間

// HMAC-SHA256署名を生成
async function createSignature(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const keyData = encoder.encode(secret)
  const messageData = encoder.encode(data)

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )

  const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageData)
  const signatureArray = new Uint8Array(signature)
  return btoa(String.fromCharCode(...signatureArray))
}

// HMAC-SHA256署名を検証
async function verifySignature(
  data: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const expectedSignature = await createSignature(data, secret)
  // タイミング攻撃対策のため、定数時間比較
  if (signature.length !== expectedSignature.length) {
    return false
  }
  let result = 0
  for (let i = 0; i < signature.length; i++) {
    result |= signature.charCodeAt(i) ^ expectedSignature.charCodeAt(i)
  }
  return result === 0
}

// セッションデータをエンコード（HMAC-SHA256署名付き）
async function encodeSession(
  user: SessionUser,
  secret: string
): Promise<string> {
  const data = JSON.stringify(user)
  const encoded = btoa(encodeURIComponent(data))
  const signature = await createSignature(encoded, secret)
  return `${encoded}.${signature}`
}

// セッションデータをデコード（署名検証付き）
async function decodeSession(
  value: string,
  secret: string
): Promise<SessionUser | null> {
  try {
    const parts = value.split('.')
    if (parts.length !== 2) {
      return null
    }
    const [encoded, signature] = parts

    // 署名検証
    const isValid = await verifySignature(encoded, signature, secret)
    if (!isValid) {
      return null
    }

    const data = decodeURIComponent(atob(encoded))
    return JSON.parse(data)
  } catch {
    return null
  }
}

// SESSION_SECRETを取得（未設定時はエラー）
function getSessionSecret(env: Env): string {
  if (!env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET is required but not set')
  }
  return env.SESSION_SECRET
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyContext = Context<any, any, any>

// セッションを設定
export async function setSession(c: AnyContext, user: SessionUser): Promise<void> {
  const secret = getSessionSecret(c.env)
  const value = await encodeSession(user, secret)

  setCookie(c, SESSION_COOKIE_NAME, value, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

// セッションを取得
export async function getSession(c: AnyContext): Promise<SessionUser | null> {
  const value = getCookie(c, SESSION_COOKIE_NAME)
  if (!value) return null

  const secret = getSessionSecret(c.env)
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
  const user = await getSession(c)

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
