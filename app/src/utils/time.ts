import type { Break, LeaveType } from '../types'

// 時刻を分に変換 (HH:MM -> 分)
export function timeToMinutes(time: string | null): number | null {
  if (!time) return null
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// 分を時刻に変換 (分 -> HH:MM)
export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`
}

// 分を時間形式に変換 (分 -> Xh XXm)
export function minutesToHourMinute(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours}h${mins.toString().padStart(2, '0')}m`
}

// 分を日本語時間形式に変換 (分 -> X時間XX分)
export function minutesToJapaneseFormat(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (mins === 0) {
    return `${hours}時間`
  }
  return `${hours}時間${mins.toString().padStart(2, '0')}分`
}

// 中抜け時間の合計を計算（分）
export function calculateBreakMinutes(breaks: Break[]): number {
  return breaks.reduce((total, b) => {
    if (!b.break_start || !b.break_end) return total
    const start = timeToMinutes(b.break_start)
    const end = timeToMinutes(b.break_end)
    if (start === null || end === null) return total
    return total + (end - start)
  }, 0)
}

// 法定休憩時間の計算（分）
// 6時間超〜8時間以下: 45分
// 8時間超: 60分
export function calculateLegalBreakMinutes(workMinutes: number): number {
  if (workMinutes > 8 * 60) {
    return 60
  } else if (workMinutes > 6 * 60) {
    return 45
  }
  return 0
}

// 実労働時間の計算
export function calculateActualWorkMinutes(
  clockIn: string | null,
  clockOut: string | null,
  breaks: Break[],
  leaveType: LeaveType
): { workMinutes: number; breakMinutes: number } {
  // 一日休の場合は実労働時間0
  if (leaveType === 'full_day') {
    return { workMinutes: 0, breakMinutes: 0 }
  }

  const inMinutes = timeToMinutes(clockIn)
  const outMinutes = timeToMinutes(clockOut)

  if (inMinutes === null || outMinutes === null) {
    return { workMinutes: 0, breakMinutes: 0 }
  }

  // 総時間
  const totalMinutes = outMinutes - inMinutes

  // 中抜け時間
  const breakMinutesTotal = calculateBreakMinutes(breaks)

  // 休憩前の労働時間
  const preBreakWork = totalMinutes - breakMinutesTotal

  // 法定休憩時間
  const legalBreak = calculateLegalBreakMinutes(preBreakWork)

  // 実労働時間 = 総時間 - 中抜け - 法定休憩
  const workMinutes = Math.max(0, preBreakWork - legalBreak)

  return { workMinutes, breakMinutes: legalBreak }
}

// 現在時刻を取得（日本時間）
export function getCurrentTime(): string {
  const now = new Date()
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return jst.toISOString().slice(11, 16)
}

// 現在日付を取得（日本時間）
export function getCurrentDate(): string {
  const now = new Date()
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return jst.toISOString().slice(0, 10)
}

// 日付をフォーマット
export function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  const weekdays = ['日', '月', '火', '水', '木', '金', '土']
  const month = date.getMonth() + 1
  const day = date.getDate()
  const weekday = weekdays[date.getDay()]
  return `${month}/${day}（${weekday}）`
}

// 日付をフルフォーマット
export function formatDateFull(dateStr: string): string {
  const date = new Date(dateStr)
  const weekdays = ['日', '月', '火', '水', '木', '金', '土']
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  const weekday = weekdays[date.getDay()]
  return `${year}年${month}月${day}日（${weekday}）`
}

// 月の日数を取得
export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

// 月の全日付を取得
export function getMonthDates(yearMonth: string): string[] {
  const [year, month] = yearMonth.split('-').map(Number)
  const daysInMonth = getDaysInMonth(year, month)
  const dates: string[] = []

  for (let day = 1; day <= daysInMonth; day++) {
    dates.push(`${yearMonth}-${day.toString().padStart(2, '0')}`)
  }

  return dates
}

// 当月かどうかを判定
export function isCurrentMonth(yearMonth: string): boolean {
  const currentYearMonth = getCurrentDate().slice(0, 7)
  return yearMonth === currentYearMonth
}

// 過去の月かどうかを判定
export function isPastMonth(yearMonth: string): boolean {
  const currentYearMonth = getCurrentDate().slice(0, 7)
  return yearMonth < currentYearMonth
}

// 未来日かどうかを判定
export function isFutureDate(dateStr: string): boolean {
  return dateStr > getCurrentDate()
}

// 直近12ヶ月の年月リストを取得
export function getRecentMonths(count: number = 12): string[] {
  const months: string[] = []
  const now = new Date()
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)

  for (let i = 0; i < count; i++) {
    const date = new Date(jst.getFullYear(), jst.getMonth() - i, 1)
    const year = date.getFullYear()
    const month = (date.getMonth() + 1).toString().padStart(2, '0')
    months.push(`${year}-${month}`)
  }

  return months
}

// 前月の年月を取得
export function getPreviousMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number)
  const date = new Date(year, month - 2, 1)
  const newYear = date.getFullYear()
  const newMonth = (date.getMonth() + 1).toString().padStart(2, '0')
  return `${newYear}-${newMonth}`
}

// 翌月の年月を取得
export function getNextMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number)
  const date = new Date(year, month, 1)
  const newYear = date.getFullYear()
  const newMonth = (date.getMonth() + 1).toString().padStart(2, '0')
  return `${newYear}-${newMonth}`
}

// 年月を表示形式に変換
export function formatYearMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-')
  return `${year}年${parseInt(month)}月`
}
