import type { Env } from '../types'
import { generatePassword } from '../utils/password'

interface Auth0User {
  user_id: string
  email: string
  name: string
  username?: string
}

interface Auth0TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

// Management API用のアクセストークンを取得
async function getManagementToken(env: Env): Promise<string> {
  const response = await fetch(`https://${env.AUTH0_DOMAIN}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: env.AUTH0_MANAGEMENT_CLIENT_ID || env.AUTH0_CLIENT_ID,
      client_secret: env.AUTH0_MANAGEMENT_CLIENT_SECRET || env.AUTH0_CLIENT_SECRET,
      audience: `https://${env.AUTH0_DOMAIN}/api/v2/`,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to get Auth0 management token')
  }

  const data = (await response.json()) as Auth0TokenResponse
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

// Auth0のログインURLを生成
export function getAuth0LoginUrl(env: Env, state: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: env.AUTH0_CLIENT_ID,
    redirect_uri: env.AUTH0_CALLBACK_URL,
    scope: 'openid profile',
    state,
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

// 認可コードをトークンに交換
export async function exchangeCodeForToken(
  env: Env,
  code: string
): Promise<{ accessToken: string; idToken: string }> {
  const response = await fetch(`https://${env.AUTH0_DOMAIN}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: env.AUTH0_CLIENT_ID,
      client_secret: env.AUTH0_CLIENT_SECRET,
      code,
      redirect_uri: env.AUTH0_CALLBACK_URL,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to exchange code for token')
  }

  const data = (await response.json()) as {
    access_token: string
    id_token: string
  }

  return {
    accessToken: data.access_token,
    idToken: data.id_token,
  }
}

// IDトークンをデコード（簡易版、署名検証なし）
export function decodeIdToken(idToken: string): {
  sub: string
  name?: string
  nickname?: string
} {
  const parts = idToken.split('.')
  if (parts.length !== 3) {
    throw new Error('Invalid ID token')
  }

  const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
  return payload
}
