import type { Context, Next } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { SessionUser, Env } from '../types'

const SESSION_COOKIE_NAME = 'kintai_session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 30 // 30日間
const SESSION_KV_PREFIX = 'session:'

// セッションIDを生成（暗号学的に安全なランダム文字列）
function generateSessionId(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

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

// セッションIDを署名付きでエンコード
async function encodeSessionId(
  sessionId: string,
  secret: string
): Promise<string> {
  const signature = await createSignature(sessionId, secret)
  return `${sessionId}.${signature}`
}

// 署名付きセッションIDをデコード・検証
async function decodeSessionId(
  value: string,
  secret: string
): Promise<string | null> {
  try {
    const parts = value.split('.')
    if (parts.length !== 2) {
      return null
    }
    const [sessionId, signature] = parts

    // 署名検証
    const isValid = await verifySignature(sessionId, signature, secret)
    if (!isValid) {
      return null
    }

    return sessionId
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

// SESSION_KVを取得（未設定時はエラー）
function getSessionKv(env: Env): KVNamespace {
  if (!env.SESSION_KV) {
    throw new Error('SESSION_KV is required but not set')
  }
  return env.SESSION_KV
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyContext = Context<any, any, any>

// セッションを設定（KVに保存、Cookieには署名付きセッションIDのみ）
export async function setSession(c: AnyContext, user: SessionUser): Promise<void> {
  const secret = getSessionSecret(c.env)
  const kv = getSessionKv(c.env)

  // セッションIDを生成
  const sessionId = generateSessionId()

  // KVにユーザー情報を保存（有効期限付き）
  const kvKey = `${SESSION_KV_PREFIX}${sessionId}`
  await kv.put(kvKey, JSON.stringify(user), {
    expirationTtl: SESSION_MAX_AGE,
  })

  // Cookieには署名付きセッションIDのみを保存
  const signedSessionId = await encodeSessionId(sessionId, secret)

  setCookie(c, SESSION_COOKIE_NAME, signedSessionId, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

// セッションを取得（Cookieから署名付きセッションIDを検証し、KVからユーザー情報を取得）
export async function getSession(c: AnyContext): Promise<SessionUser | null> {
  const value = getCookie(c, SESSION_COOKIE_NAME)
  if (!value) return null

  const secret = getSessionSecret(c.env)
  const kv = getSessionKv(c.env)

  // 署名を検証してセッションIDを取得
  const sessionId = await decodeSessionId(value, secret)
  if (!sessionId) return null

  // KVからユーザー情報を取得
  const kvKey = `${SESSION_KV_PREFIX}${sessionId}`
  const userData = await kv.get(kvKey)
  if (!userData) return null

  try {
    return JSON.parse(userData) as SessionUser
  } catch {
    return null
  }
}

// セッションを破棄（KVからも削除）
export async function clearSession(c: AnyContext): Promise<void> {
  const value = getCookie(c, SESSION_COOKIE_NAME)

  if (value) {
    const secret = getSessionSecret(c.env)
    const kv = getSessionKv(c.env)

    // 署名を検証してセッションIDを取得
    const sessionId = await decodeSessionId(value, secret)
    if (sessionId) {
      // KVから削除
      const kvKey = `${SESSION_KV_PREFIX}${sessionId}`
      await kv.delete(kvKey)
    }
  }

  // Cookieを削除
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
