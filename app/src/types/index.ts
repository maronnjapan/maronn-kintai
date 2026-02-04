// ユーザー種別（アクセストークンのpermissionsから判断）
export type UserRole = 'employee' | 'admin'

// 管理者権限を示すパーミッション
export const ADMIN_PERMISSION = 'admin:users'

// 休暇種別
export type LeaveType =
  | 'none'
  | 'am_leave'
  | 'pm_leave'
  | 'full_day'
  | 'special'
  | 'compensatory'
  | 'absent'
  | 'other'

// 有給トランザクション種別
export type PaidLeaveTransactionType = 'grant' | 'use'

// アラート種別
export type AlertType =
  | 'clock_in_missing'
  | 'clock_out_missing'
  | 'break_end_missing'
  | 'no_attendance'

// ユーザー（データベースモデル - roleは保存しない）
export interface User {
  id: string
  employee_id: string
  name: string
  paid_leave_balance: number
  auth0_user_id: string | null
  created_at: string
  updated_at: string
}

// 勤怠記録
export interface Attendance {
  id: string
  user_id: string
  date: string
  clock_in: string | null
  clock_out: string | null
  leave_type: LeaveType
  leave_detail: string | null
  created_at: string
  updated_at: string
}

// 中抜け記録
export interface Break {
  id: string
  attendance_id: string
  break_start: string
  break_end: string | null
  sequence: number
  created_at: string
}

// 勤怠修正履歴
export interface AttendanceModification {
  id: string
  attendance_id: string
  modified_by: string
  field_name: string
  old_value: string | null
  new_value: string | null
  reason: string
  modified_at: string
}

// 有給付与履歴
export interface PaidLeaveTransaction {
  id: string
  user_id: string
  amount: number
  transaction_type: PaidLeaveTransactionType
  date: string
  created_at: string
}

// アラート
export interface Alert {
  user_id: string
  user_name: string
  employee_id: string
  date: string
  type: AlertType
}

// 勤怠詳細（中抜け込み）
export interface AttendanceWithBreaks extends Attendance {
  breaks: Break[]
  modifications?: AttendanceModification[]
  user?: User
}

// 打刻状態
export type ClockStatus =
  | 'not_clocked_in'
  | 'clocked_in'
  | 'on_break'
  | 'clocked_out'

// 本日の打刻状態レスポンス
export interface TodayStatus {
  status: ClockStatus
  attendance: AttendanceWithBreaks | null
  currentTime: string
}

// セッションユーザー（roleはアクセストークンのpermissionsから判断）
export interface SessionUser {
  id: string
  employee_id: string
  name: string
  role: UserRole
  paid_leave_balance: number
}

// 環境変数の型
export interface Env {
  DB: D1Database
  // セッション用KVストア
  SESSION_KV: KVNamespace
  // ログイン用Auth0クレデンシャル
  AUTH0_DOMAIN: string
  AUTH0_CLIENT_ID: string
  AUTH0_CLIENT_SECRET: string
  AUTH0_CALLBACK_URL: string
  AUTH0_AUDIENCE: string
  // 管理用Auth0クレデンシャル（ユーザー作成・削除・パスワードリセット用）
  AUTH0_MANAGEMENT_CLIENT_ID: string
  AUTH0_MANAGEMENT_CLIENT_SECRET: string
  // セッション署名用シークレット（必須）
  SESSION_SECRET: string
}

// CSVエクスポート行
export interface CsvRow {
  employee_id: string
  name: string
  date: string
  clock_in: string
  clock_out: string
  break1_start: string
  break1_end: string
  break2_start: string
  break2_end: string
  break3_start: string
  break3_end: string
  break4_start: string
  break4_end: string
  break5_start: string
  break5_end: string
  actual_work_time: string
  break_time: string
  leave_type: string
  remarks: string
}

// 勤怠修正リクエスト
export interface AttendanceUpdateRequest {
  clock_in?: string | null
  clock_out?: string | null
  leave_type?: LeaveType
  leave_detail?: string | null
  breaks?: Array<{
    break_start: string
    break_end: string | null
  }>
  reason?: string
}

// ダッシュボード情報
export interface DashboardData {
  clockedIn: Array<{ user: User; clockInTime: string }>
  notClockedIn: User[]
  onLeave: Array<{ user: User; leaveType: LeaveType }>
  alerts: Alert[]
}

// 休暇種別の表示名マッピング
export const leaveTypeLabels: Record<LeaveType, string> = {
  none: 'なし',
  am_leave: '午前休',
  pm_leave: '午後休',
  full_day: '一日休（有給）',
  special: '特別休暇',
  compensatory: '代休',
  absent: '欠勤',
  other: 'その他',
}

// 休暇種別の有給消化日数
export const leaveTypePaidDays: Record<LeaveType, number> = {
  none: 0,
  am_leave: 0.5,
  pm_leave: 0.5,
  full_day: 1,
  special: 0,
  compensatory: 0,
  absent: 0,
  other: 0,
}

// アラート種別の表示名
export const alertTypeLabels: Record<AlertType, string> = {
  clock_in_missing: '出勤忘れ',
  clock_out_missing: '退勤忘れ',
  break_end_missing: '中抜け忘れ',
  no_attendance: '打刻なし',
}
