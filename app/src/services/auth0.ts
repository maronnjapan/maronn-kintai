import type { Env, UserRole } from '../types'
import { ADMIN_PERMISSION } from '../types'
import { generatePassword } from '../utils/password'

interface Auth0User {
  user_id: string
  email: string
  name: string
  username?: string
}

interface Auth0TokenResponse {
  access_token: string
  id_token: string
  token_type: string
  expires_in: number
}

interface JWK {
  kty: string
  use?: string
  kid: string
  alg?: string
  n?: string
  e?: string
}

interface JWKS {
  keys: JWK[]
}

interface IdTokenPayload {
  iss: string
  sub: string
  aud: string | string[]
  exp: number
  iat: number
  nonce?: string
  name?: string
  nickname?: string
}

interface AccessTokenPayload {
  iss: string
  sub: string
  aud: string | string[]
  exp: number
  iat: number
  permissions?: string[]
}

// JWKSキャッシュ
let jwksCache: { keys: Map<string, CryptoKey>; fetchedAt: number } | null = null
const JWKS_CACHE_TTL = 60 * 60 * 1000 // 1時間

// 管理用クレデンシャルを検証（必須）
function validateManagementCredentials(env: Env): void {
  if (!env.AUTH0_MANAGEMENT_CLIENT_ID) {
    throw new Error('AUTH0_MANAGEMENT_CLIENT_ID is required but not set')
  }
  if (!env.AUTH0_MANAGEMENT_CLIENT_SECRET) {
    throw new Error('AUTH0_MANAGEMENT_CLIENT_SECRET is required but not set')
  }
}

// ログイン用クレデンシャルを検証（必須）
function validateLoginCredentials(env: Env): void {
  if (!env.AUTH0_DOMAIN) {
    throw new Error('AUTH0_DOMAIN is required but not set')
  }
  if (!env.AUTH0_CLIENT_ID) {
    throw new Error('AUTH0_CLIENT_ID is required but not set')
  }
  if (!env.AUTH0_CLIENT_SECRET) {
    throw new Error('AUTH0_CLIENT_SECRET is required but not set')
  }
  if (!env.AUTH0_CALLBACK_URL) {
    throw new Error('AUTH0_CALLBACK_URL is required but not set')
  }
  if (!env.AUTH0_AUDIENCE) {
    throw new Error('AUTH0_AUDIENCE is required but not set')
  }
}

// ランダムな文字列を生成（state, nonce, code_verifier用）
export function generateRandomString(length: number = 32): string {
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return btoa(String.fromCharCode(...array))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}

// PKCE code_challengeを生成
export async function generateCodeChallenge(
  codeVerifier: string
): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(codeVerifier)
  const digest = await crypto.subtle.digest('SHA-256', data)
  const digestArray = new Uint8Array(digest)
  return btoa(String.fromCharCode(...digestArray))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}

// JWKSを取得
async function fetchJWKS(domain: string): Promise<JWKS> {
  const response = await fetch(`https://${domain}/.well-known/jwks.json`)
  if (!response.ok) {
    throw new Error('Failed to fetch JWKS')
  }
  return response.json()
}

// JWKをCryptoKeyに変換
async function jwkToCryptoKey(jwk: JWK): Promise<CryptoKey> {
  if (jwk.kty !== 'RSA') {
    throw new Error(`Unsupported key type: ${jwk.kty}`)
  }

  return crypto.subtle.importKey(
    'jwk',
    {
      kty: jwk.kty,
      n: jwk.n,
      e: jwk.e,
      alg: jwk.alg || 'RS256',
      use: 'sig',
    },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  )
}

// JWKSから公開鍵を取得（キャッシュ付き）
async function getPublicKey(domain: string, kid: string): Promise<CryptoKey> {
  const now = Date.now()

  // キャッシュが有効な場合
  if (jwksCache && now - jwksCache.fetchedAt < JWKS_CACHE_TTL) {
    const cachedKey = jwksCache.keys.get(kid)
    if (cachedKey) {
      return cachedKey
    }
  }

  // JWKSを取得
  const jwks = await fetchJWKS(domain)
  const keys = new Map<string, CryptoKey>()

  for (const jwk of jwks.keys) {
    if (jwk.use === 'sig' || !jwk.use) {
      const cryptoKey = await jwkToCryptoKey(jwk)
      keys.set(jwk.kid, cryptoKey)
    }
  }

  jwksCache = { keys, fetchedAt: now }

  const key = keys.get(kid)
  if (!key) {
    throw new Error(`Key not found: ${kid}`)
  }
  return key
}

// Base64URL文字列をデコード
function base64UrlDecode(str: string): Uint8Array {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/')
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(base64 + padding)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

// JWTの署名を検証
async function verifyJwtSignature(
  token: string,
  domain: string
): Promise<boolean> {
  const parts = token.split('.')
  if (parts.length !== 3) {
    return false
  }

  const [headerB64, payloadB64, signatureB64] = parts
  const headerJson = JSON.parse(
    new TextDecoder().decode(base64UrlDecode(headerB64))
  )

  if (headerJson.alg !== 'RS256') {
    throw new Error(`Unsupported algorithm: ${headerJson.alg}`)
  }

  const publicKey = await getPublicKey(domain, headerJson.kid)
  const signature = base64UrlDecode(signatureB64)
  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`)

  return crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    signature,
    signedData
  )
}

// JWTペイロードをデコード
function decodeJwtPayload<T>(token: string): T {
  const parts = token.split('.')
  if (parts.length !== 3) {
    throw new Error('Invalid JWT format')
  }
  const payloadJson = new TextDecoder().decode(base64UrlDecode(parts[1]))
  return JSON.parse(payloadJson)
}

// IDトークンを検証
async function verifyIdToken(
  idToken: string,
  env: Env,
  nonce: string
): Promise<IdTokenPayload> {
  // 署名検証
  const isValid = await verifyJwtSignature(idToken, env.AUTH0_DOMAIN)
  if (!isValid) {
    throw new Error('Invalid ID token signature')
  }

  const payload = decodeJwtPayload<IdTokenPayload>(idToken)

  // issuer検証
  const expectedIssuer = `https://${env.AUTH0_DOMAIN}/`
  if (payload.iss !== expectedIssuer) {
    throw new Error(`Invalid issuer: ${payload.iss}`)
  }

  // audience検証
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
  if (!audiences.includes(env.AUTH0_CLIENT_ID)) {
    throw new Error(`Invalid audience: ${payload.aud}`)
  }

  // expiration検証
  const now = Math.floor(Date.now() / 1000)
  if (payload.exp < now) {
    throw new Error('ID token has expired')
  }

  // nonce検証
  if (payload.nonce !== nonce) {
    throw new Error('Invalid nonce')
  }

  return payload
}

// アクセストークンを検証
async function verifyAccessToken(
  accessToken: string,
  env: Env
): Promise<AccessTokenPayload> {
  // 署名検証
  const isValid = await verifyJwtSignature(accessToken, env.AUTH0_DOMAIN)
  if (!isValid) {
    throw new Error('Invalid access token signature')
  }

  const payload = decodeJwtPayload<AccessTokenPayload>(accessToken)

  // issuer検証
  const expectedIssuer = `https://${env.AUTH0_DOMAIN}/`
  if (payload.iss !== expectedIssuer) {
    throw new Error(`Invalid issuer: ${payload.iss}`)
  }

  // audience検証
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
  if (!audiences.includes(env.AUTH0_AUDIENCE)) {
    throw new Error(`Invalid audience: ${payload.aud}`)
  }

  // expiration検証
  const now = Math.floor(Date.now() / 1000)
  if (payload.exp < now) {
    throw new Error('Access token has expired')
  }

  return payload
}

// アクセストークンから管理者権限を確認
export function hasAdminPermission(accessTokenPayload: AccessTokenPayload): boolean {
  const permissions = accessTokenPayload.permissions || []
  return permissions.includes(ADMIN_PERMISSION)
}

// 権限を判定
export function determineRole(accessTokenPayload: AccessTokenPayload): UserRole {
  return hasAdminPermission(accessTokenPayload) ? 'admin' : 'employee'
}

// Management API用のアクセストークンを取得
async function getManagementToken(env: Env): Promise<string> {
  validateManagementCredentials(env)

  const response = await fetch(`https://${env.AUTH0_DOMAIN}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: env.AUTH0_MANAGEMENT_CLIENT_ID,
      client_secret: env.AUTH0_MANAGEMENT_CLIENT_SECRET,
      audience: `https://${env.AUTH0_DOMAIN}/api/v2/`,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to get Auth0 management token')
  }

  const data = (await response.json()) as { access_token: string }
  return data.access_token
}

// Auth0ユーザーを作成
export async function createAuth0User(
  env: Env,
  employeeId: string,
  name: string
): Promise<{ auth0UserId: string; password: string }> {
  const token = await getManagementToken(env)
  const password = generatePassword(16)

  const response = await fetch(
    `https://${env.AUTH0_DOMAIN}/api/v2/users`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        connection: 'Username-Password-Authentication',
        username: employeeId,
        password: password,
        name: name,
        // 初回ログイン時にパスワード変更を強制
        user_metadata: {
          require_password_change: true,
        },
      }),
    }
  )

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Failed to create Auth0 user: ${error}`)
  }

  const user = (await response.json()) as Auth0User
  return {
    auth0UserId: user.user_id,
    password,
  }
}

// Auth0ユーザーのパスワードをリセット
export async function resetAuth0Password(
  env: Env,
  auth0UserId: string
): Promise<string> {
  const token = await getManagementToken(env)
  const password = generatePassword(16)

  const response = await fetch(
    `https://${env.AUTH0_DOMAIN}/api/v2/users/${encodeURIComponent(auth0UserId)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        password: password,
        // 次回ログイン時にパスワード変更を強制
        user_metadata: {
          require_password_change: true,
        },
      }),
    }
  )

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Failed to reset Auth0 password: ${error}`)
  }

  return password
}

// Auth0ユーザーを削除
export async function deleteAuth0User(
  env: Env,
  auth0UserId: string
): Promise<void> {
  const token = await getManagementToken(env)

  const response = await fetch(
    `https://${env.AUTH0_DOMAIN}/api/v2/users/${encodeURIComponent(auth0UserId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  if (!response.ok && response.status !== 404) {
    const error = await response.text()
    throw new Error(`Failed to delete Auth0 user: ${error}`)
  }
}

// Auth0認証パラメータを生成（state, nonce, code_verifier, code_challenge）
export interface AuthParams {
  state: string
  nonce: string
  codeVerifier: string
  codeChallenge: string
}

export async function generateAuthParams(): Promise<AuthParams> {
  const state = generateRandomString(32)
  const nonce = generateRandomString(32)
  const codeVerifier = generateRandomString(64)
  const codeChallenge = await generateCodeChallenge(codeVerifier)

  return { state, nonce, codeVerifier, codeChallenge }
}

// Auth0のログインURLを生成（PKCE対応）
export function getAuth0LoginUrl(
  env: Env,
  state: string,
  nonce: string,
  codeChallenge: string
): string {
  validateLoginCredentials(env)

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: env.AUTH0_CLIENT_ID,
    redirect_uri: env.AUTH0_CALLBACK_URL,
    scope: 'openid profile',
    audience: env.AUTH0_AUDIENCE,
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  })

  return `https://${env.AUTH0_DOMAIN}/authorize?${params.toString()}`
}

// Auth0のログアウトURLを生成
export function getAuth0LogoutUrl(env: Env, returnTo: string): string {
  const params = new URLSearchParams({
    client_id: env.AUTH0_CLIENT_ID,
    returnTo,
  })

  return `https://${env.AUTH0_DOMAIN}/v2/logout?${params.toString()}`
}

// 認可コードをトークンに交換（PKCE対応）
export async function exchangeCodeForToken(
  env: Env,
  code: string,
  codeVerifier: string
): Promise<{ accessToken: string; idToken: string }> {
  validateLoginCredentials(env)

  const response = await fetch(`https://${env.AUTH0_DOMAIN}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: env.AUTH0_CLIENT_ID,
      client_secret: env.AUTH0_CLIENT_SECRET,
      code,
      redirect_uri: env.AUTH0_CALLBACK_URL,
      code_verifier: codeVerifier,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Failed to exchange code for token: ${error}`)
  }

  const data = (await response.json()) as Auth0TokenResponse

  return {
    accessToken: data.access_token,
    idToken: data.id_token,
  }
}

// トークンを検証してユーザー情報を取得
export interface VerifiedTokens {
  idTokenPayload: IdTokenPayload
  accessTokenPayload: AccessTokenPayload
  role: UserRole
}

export async function verifyTokens(
  env: Env,
  accessToken: string,
  idToken: string,
  nonce: string
): Promise<VerifiedTokens> {
  // IDトークンを検証
  const idTokenPayload = await verifyIdToken(idToken, env, nonce)

  // アクセストークンを検証
  const accessTokenPayload = await verifyAccessToken(accessToken, env)

  // 権限を判定
  const role = determineRole(accessTokenPayload)

  return { idTokenPayload, accessTokenPayload, role }
}
