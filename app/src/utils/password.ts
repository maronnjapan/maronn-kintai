// パスワード生成用の文字セット
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz'
const NUMBERS = '0123456789'
const SYMBOLS = '!@#$%^&*'

const ALL_CHARS = UPPERCASE + LOWERCASE + NUMBERS + SYMBOLS

// ランダムな文字を取得
function getRandomChar(chars: string): string {
  const array = new Uint32Array(1)
  crypto.getRandomValues(array)
  return chars[array[0] % chars.length]
}

// ランダムパスワード生成（15文字以上）
export function generatePassword(length: number = 16): string {
  if (length < 15) {
    length = 15
  }

  // 各文字種を少なくとも1つ含める
  const required = [
    getRandomChar(UPPERCASE),
    getRandomChar(LOWERCASE),
    getRandomChar(NUMBERS),
    getRandomChar(SYMBOLS),
  ]

  // 残りをランダムに埋める
  const remaining: string[] = []
  for (let i = required.length; i < length; i++) {
    remaining.push(getRandomChar(ALL_CHARS))
  }

  // シャッフル
  const password = [...required, ...remaining]
  for (let i = password.length - 1; i > 0; i--) {
    const array = new Uint32Array(1)
    crypto.getRandomValues(array)
    const j = array[0] % (i + 1)
    ;[password[i], password[j]] = [password[j], password[i]]
  }

  return password.join('')
}

// パスワード強度チェック
export function isValidPassword(password: string): boolean {
  if (password.length < 15) {
    return false
  }

  const hasUppercase = /[A-Z]/.test(password)
  const hasLowercase = /[a-z]/.test(password)
  const hasNumber = /[0-9]/.test(password)
  const hasSymbol = /[!@#$%^&*]/.test(password)

  return hasUppercase && hasLowercase && hasNumber && hasSymbol
}
