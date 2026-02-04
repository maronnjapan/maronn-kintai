-- ユーザーテーブル
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  employee_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'employee' CHECK (role IN ('employee', 'admin')),
  paid_leave_balance REAL DEFAULT 0,
  auth0_user_id TEXT UNIQUE,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- 勤怠記録テーブル
CREATE TABLE IF NOT EXISTS attendances (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  clock_in TEXT,
  clock_out TEXT,
  leave_type TEXT DEFAULT 'none' CHECK (leave_type IN ('none', 'am_leave', 'pm_leave', 'full_day', 'special', 'compensatory', 'absent', 'other')),
  leave_detail TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, date)
);

-- 中抜け記録テーブル
CREATE TABLE IF NOT EXISTS breaks (
  id TEXT PRIMARY KEY,
  attendance_id TEXT NOT NULL REFERENCES attendances(id) ON DELETE CASCADE,
  break_start TEXT NOT NULL,
  break_end TEXT,
  sequence INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(attendance_id, sequence)
);

-- 勤怠修正履歴テーブル
CREATE TABLE IF NOT EXISTS attendance_modifications (
  id TEXT PRIMARY KEY,
  attendance_id TEXT NOT NULL REFERENCES attendances(id) ON DELETE CASCADE,
  modified_by TEXT NOT NULL REFERENCES users(id),
  field_name TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  reason TEXT NOT NULL,
  modified_at TEXT DEFAULT (datetime('now'))
);

-- 有給付与履歴テーブル
CREATE TABLE IF NOT EXISTS paid_leave_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('grant', 'use')),
  date TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

-- インデックス
CREATE INDEX IF NOT EXISTS idx_attendances_user_date ON attendances(user_id, date);
CREATE INDEX IF NOT EXISTS idx_attendances_date ON attendances(date);
CREATE INDEX IF NOT EXISTS idx_breaks_attendance ON breaks(attendance_id);
CREATE INDEX IF NOT EXISTS idx_modifications_attendance ON attendance_modifications(attendance_id);
CREATE INDEX IF NOT EXISTS idx_paid_leave_user ON paid_leave_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_users_employee_id ON users(employee_id);
CREATE INDEX IF NOT EXISTS idx_users_auth0_id ON users(auth0_user_id);
