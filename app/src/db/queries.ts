import type {
  User,
  Attendance,
  Break,
  AttendanceModification,
  PaidLeaveTransaction,
  AttendanceWithBreaks,
  LeaveType,
  UserRole,
  PaidLeaveTransactionType,
} from '../types'

// UUID生成
export function generateId(): string {
  return crypto.randomUUID()
}

// ユーザークエリ
export const userQueries = {
  // ユーザー作成
  async create(
    db: D1Database,
    data: {
      employee_id: string
      name: string
      role?: UserRole
      auth0_user_id?: string
    }
  ): Promise<User> {
    const id = generateId()
    const now = new Date().toISOString()
    await db
      .prepare(
        `INSERT INTO users (id, employee_id, name, role, auth0_user_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        data.employee_id,
        data.name,
        data.role || 'employee',
        data.auth0_user_id || null,
        now,
        now
      )
      .run()
    return this.findById(db, id) as Promise<User>
  },

  // IDでユーザー取得
  async findById(db: D1Database, id: string): Promise<User | null> {
    const result = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(id)
      .first<User>()
    return result || null
  },

  // 社員IDでユーザー取得
  async findByEmployeeId(
    db: D1Database,
    employeeId: string
  ): Promise<User | null> {
    const result = await db
      .prepare('SELECT * FROM users WHERE employee_id = ?')
      .bind(employeeId)
      .first<User>()
    return result || null
  },

  // Auth0 IDでユーザー取得
  async findByAuth0Id(db: D1Database, auth0Id: string): Promise<User | null> {
    const result = await db
      .prepare('SELECT * FROM users WHERE auth0_user_id = ?')
      .bind(auth0Id)
      .first<User>()
    return result || null
  },

  // 全ユーザー取得
  async findAll(db: D1Database): Promise<User[]> {
    const result = await db
      .prepare('SELECT * FROM users ORDER BY employee_id')
      .all<User>()
    return result.results
  },

  // ユーザー検索
  async search(db: D1Database, query: string): Promise<User[]> {
    const searchTerm = `%${query}%`
    const result = await db
      .prepare(
        `SELECT * FROM users
         WHERE employee_id LIKE ? OR name LIKE ?
         ORDER BY employee_id`
      )
      .bind(searchTerm, searchTerm)
      .all<User>()
    return result.results
  },

  // ユーザー更新
  async update(
    db: D1Database,
    id: string,
    data: Partial<{
      name: string
      role: UserRole
      paid_leave_balance: number
      auth0_user_id: string
    }>
  ): Promise<User | null> {
    const fields: string[] = []
    const values: (string | number)[] = []

    if (data.name !== undefined) {
      fields.push('name = ?')
      values.push(data.name)
    }
    if (data.role !== undefined) {
      fields.push('role = ?')
      values.push(data.role)
    }
    if (data.paid_leave_balance !== undefined) {
      fields.push('paid_leave_balance = ?')
      values.push(data.paid_leave_balance)
    }
    if (data.auth0_user_id !== undefined) {
      fields.push('auth0_user_id = ?')
      values.push(data.auth0_user_id)
    }

    if (fields.length === 0) return this.findById(db, id)

    fields.push('updated_at = ?')
    values.push(new Date().toISOString())
    values.push(id)

    await db
      .prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run()

    return this.findById(db, id)
  },

  // ユーザー削除
  async delete(db: D1Database, id: string): Promise<void> {
    await db.prepare('DELETE FROM users WHERE id = ?').bind(id).run()
  },

  // 有給残高更新
  async updatePaidLeaveBalance(
    db: D1Database,
    id: string,
    amount: number
  ): Promise<void> {
    await db
      .prepare(
        `UPDATE users SET paid_leave_balance = ?, updated_at = ? WHERE id = ?`
      )
      .bind(amount, new Date().toISOString(), id)
      .run()
  },
}

// 勤怠クエリ
export const attendanceQueries = {
  // 勤怠作成または更新
  async upsert(
    db: D1Database,
    data: {
      user_id: string
      date: string
      clock_in?: string | null
      clock_out?: string | null
      leave_type?: LeaveType
      leave_detail?: string | null
    }
  ): Promise<Attendance> {
    const existing = await this.findByUserAndDate(db, data.user_id, data.date)

    if (existing) {
      return this.update(db, existing.id, data) as Promise<Attendance>
    }

    const id = generateId()
    const now = new Date().toISOString()
    await db
      .prepare(
        `INSERT INTO attendances (id, user_id, date, clock_in, clock_out, leave_type, leave_detail, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        data.user_id,
        data.date,
        data.clock_in || null,
        data.clock_out || null,
        data.leave_type || 'none',
        data.leave_detail || null,
        now,
        now
      )
      .run()

    return this.findById(db, id) as Promise<Attendance>
  },

  // IDで勤怠取得
  async findById(db: D1Database, id: string): Promise<Attendance | null> {
    const result = await db
      .prepare('SELECT * FROM attendances WHERE id = ?')
      .bind(id)
      .first<Attendance>()
    return result || null
  },

  // ユーザーと日付で勤怠取得
  async findByUserAndDate(
    db: D1Database,
    userId: string,
    date: string
  ): Promise<Attendance | null> {
    const result = await db
      .prepare('SELECT * FROM attendances WHERE user_id = ? AND date = ?')
      .bind(userId, date)
      .first<Attendance>()
    return result || null
  },

  // 中抜け込みの勤怠取得
  async findWithBreaks(
    db: D1Database,
    userId: string,
    date: string
  ): Promise<AttendanceWithBreaks | null> {
    const attendance = await this.findByUserAndDate(db, userId, date)
    if (!attendance) return null

    const breaks = await breakQueries.findByAttendanceId(db, attendance.id)
    const modifications = await modificationQueries.findByAttendanceId(
      db,
      attendance.id
    )

    return {
      ...attendance,
      breaks,
      modifications,
    }
  },

  // ユーザーの月別勤怠取得
  async findByUserAndMonth(
    db: D1Database,
    userId: string,
    yearMonth: string
  ): Promise<AttendanceWithBreaks[]> {
    const result = await db
      .prepare(
        `SELECT * FROM attendances
         WHERE user_id = ? AND date LIKE ?
         ORDER BY date DESC`
      )
      .bind(userId, `${yearMonth}%`)
      .all<Attendance>()

    const attendances: AttendanceWithBreaks[] = []
    for (const attendance of result.results) {
      const breaks = await breakQueries.findByAttendanceId(db, attendance.id)
      attendances.push({ ...attendance, breaks })
    }
    return attendances
  },

  // 日付の全勤怠取得
  async findByDate(
    db: D1Database,
    date: string
  ): Promise<(AttendanceWithBreaks & { user: User })[]> {
    const result = await db
      .prepare(
        `SELECT a.*, u.employee_id, u.name, u.role, u.paid_leave_balance
         FROM attendances a
         JOIN users u ON a.user_id = u.id
         WHERE a.date = ?
         ORDER BY u.employee_id`
      )
      .bind(date)
      .all()

    const attendances: (AttendanceWithBreaks & { user: User })[] = []
    for (const row of result.results) {
      const r = row as Record<string, unknown>
      const breaks = await breakQueries.findByAttendanceId(db, r.id as string)
      attendances.push({
        id: r.id as string,
        user_id: r.user_id as string,
        date: r.date as string,
        clock_in: r.clock_in as string | null,
        clock_out: r.clock_out as string | null,
        leave_type: r.leave_type as LeaveType,
        leave_detail: r.leave_detail as string | null,
        created_at: r.created_at as string,
        updated_at: r.updated_at as string,
        breaks,
        user: {
          id: r.user_id as string,
          employee_id: r.employee_id as string,
          name: r.name as string,
          role: r.role as UserRole,
          paid_leave_balance: r.paid_leave_balance as number,
          auth0_user_id: null,
          created_at: '',
          updated_at: '',
        },
      })
    }
    return attendances
  },

  // 月別全勤怠取得（CSVエクスポート用）
  async findAllByMonth(
    db: D1Database,
    yearMonth: string
  ): Promise<(AttendanceWithBreaks & { user: User })[]> {
    const result = await db
      .prepare(
        `SELECT a.*, u.employee_id, u.name, u.role, u.paid_leave_balance
         FROM attendances a
         JOIN users u ON a.user_id = u.id
         WHERE a.date LIKE ?
         ORDER BY u.employee_id, a.date`
      )
      .bind(`${yearMonth}%`)
      .all()

    const attendances: (AttendanceWithBreaks & { user: User })[] = []
    for (const row of result.results) {
      const r = row as Record<string, unknown>
      const breaks = await breakQueries.findByAttendanceId(db, r.id as string)
      const modifications = await modificationQueries.findByAttendanceId(
        db,
        r.id as string
      )
      attendances.push({
        id: r.id as string,
        user_id: r.user_id as string,
        date: r.date as string,
        clock_in: r.clock_in as string | null,
        clock_out: r.clock_out as string | null,
        leave_type: r.leave_type as LeaveType,
        leave_detail: r.leave_detail as string | null,
        created_at: r.created_at as string,
        updated_at: r.updated_at as string,
        breaks,
        modifications,
        user: {
          id: r.user_id as string,
          employee_id: r.employee_id as string,
          name: r.name as string,
          role: r.role as UserRole,
          paid_leave_balance: r.paid_leave_balance as number,
          auth0_user_id: null,
          created_at: '',
          updated_at: '',
        },
      })
    }
    return attendances
  },

  // 勤怠更新
  async update(
    db: D1Database,
    id: string,
    data: Partial<{
      clock_in: string | null
      clock_out: string | null
      leave_type: LeaveType
      leave_detail: string | null
    }>
  ): Promise<Attendance | null> {
    const fields: string[] = []
    const values: (string | null)[] = []

    if (data.clock_in !== undefined) {
      fields.push('clock_in = ?')
      values.push(data.clock_in)
    }
    if (data.clock_out !== undefined) {
      fields.push('clock_out = ?')
      values.push(data.clock_out)
    }
    if (data.leave_type !== undefined) {
      fields.push('leave_type = ?')
      values.push(data.leave_type)
    }
    if (data.leave_detail !== undefined) {
      fields.push('leave_detail = ?')
      values.push(data.leave_detail)
    }

    if (fields.length === 0) return this.findById(db, id)

    fields.push('updated_at = ?')
    values.push(new Date().toISOString())
    values.push(id)

    await db
      .prepare(`UPDATE attendances SET ${fields.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run()

    return this.findById(db, id)
  },

  // アラート対象取得（退勤忘れ、出勤忘れ）
  async findAlerts(
    db: D1Database,
    date: string
  ): Promise<
    { user: User; attendance: Attendance | null; alertType: string }[]
  > {
    // 全ユーザー取得
    const users = await userQueries.findAll(db)
    const alerts: {
      user: User
      attendance: Attendance | null
      alertType: string
    }[] = []

    for (const user of users) {
      const attendance = await this.findByUserAndDate(db, user.id, date)

      if (!attendance) {
        // 打刻なし
        alerts.push({ user, attendance: null, alertType: 'no_attendance' })
      } else if (attendance.leave_type !== 'none') {
        // 休暇設定あり - アラート対象外
        continue
      } else if (attendance.clock_out && !attendance.clock_in) {
        // 出勤忘れ
        alerts.push({ user, attendance, alertType: 'clock_in_missing' })
      } else if (attendance.clock_in && !attendance.clock_out) {
        // 退勤忘れ
        alerts.push({ user, attendance, alertType: 'clock_out_missing' })
      } else {
        // 中抜け終了忘れチェック
        const breaks = await breakQueries.findByAttendanceId(db, attendance.id)
        const openBreak = breaks.find((b) => !b.break_end)
        if (openBreak) {
          alerts.push({ user, attendance, alertType: 'break_end_missing' })
        }
      }
    }

    return alerts
  },
}

// 中抜けクエリ
export const breakQueries = {
  // 中抜け作成
  async create(
    db: D1Database,
    data: {
      attendance_id: string
      break_start: string
      break_end?: string | null
    }
  ): Promise<Break> {
    // 次のシーケンス番号を取得
    const maxSeq = await db
      .prepare(
        'SELECT MAX(sequence) as max_seq FROM breaks WHERE attendance_id = ?'
      )
      .bind(data.attendance_id)
      .first<{ max_seq: number | null }>()
    const sequence = (maxSeq?.max_seq || 0) + 1

    const id = generateId()
    const now = new Date().toISOString()

    await db
      .prepare(
        `INSERT INTO breaks (id, attendance_id, break_start, break_end, sequence, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        data.attendance_id,
        data.break_start,
        data.break_end || null,
        sequence,
        now
      )
      .run()

    return this.findById(db, id) as Promise<Break>
  },

  // IDで中抜け取得
  async findById(db: D1Database, id: string): Promise<Break | null> {
    const result = await db
      .prepare('SELECT * FROM breaks WHERE id = ?')
      .bind(id)
      .first<Break>()
    return result || null
  },

  // 勤怠IDで中抜け取得
  async findByAttendanceId(
    db: D1Database,
    attendanceId: string
  ): Promise<Break[]> {
    const result = await db
      .prepare(
        'SELECT * FROM breaks WHERE attendance_id = ? ORDER BY sequence'
      )
      .bind(attendanceId)
      .all<Break>()
    return result.results
  },

  // 最新の未終了中抜け取得
  async findOpenBreak(
    db: D1Database,
    attendanceId: string
  ): Promise<Break | null> {
    const result = await db
      .prepare(
        `SELECT * FROM breaks
         WHERE attendance_id = ? AND break_end IS NULL
         ORDER BY sequence DESC LIMIT 1`
      )
      .bind(attendanceId)
      .first<Break>()
    return result || null
  },

  // 中抜け終了更新
  async endBreak(db: D1Database, id: string, endTime: string): Promise<Break> {
    await db
      .prepare('UPDATE breaks SET break_end = ? WHERE id = ?')
      .bind(endTime, id)
      .run()
    return this.findById(db, id) as Promise<Break>
  },

  // 勤怠の中抜けを全削除
  async deleteByAttendanceId(
    db: D1Database,
    attendanceId: string
  ): Promise<void> {
    await db
      .prepare('DELETE FROM breaks WHERE attendance_id = ?')
      .bind(attendanceId)
      .run()
  },

  // 中抜けを置き換え
  async replaceAll(
    db: D1Database,
    attendanceId: string,
    breaks: Array<{ break_start: string; break_end: string | null }>
  ): Promise<Break[]> {
    await this.deleteByAttendanceId(db, attendanceId)

    const results: Break[] = []
    for (const b of breaks) {
      const created = await this.create(db, {
        attendance_id: attendanceId,
        break_start: b.break_start,
        break_end: b.break_end,
      })
      results.push(created)
    }
    return results
  },
}

// 修正履歴クエリ
export const modificationQueries = {
  // 修正履歴作成
  async create(
    db: D1Database,
    data: {
      attendance_id: string
      modified_by: string
      field_name: string
      old_value: string | null
      new_value: string | null
      reason: string
    }
  ): Promise<AttendanceModification> {
    const id = generateId()
    const now = new Date().toISOString()

    await db
      .prepare(
        `INSERT INTO attendance_modifications
         (id, attendance_id, modified_by, field_name, old_value, new_value, reason, modified_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        data.attendance_id,
        data.modified_by,
        data.field_name,
        data.old_value,
        data.new_value,
        data.reason,
        now
      )
      .run()

    return this.findById(db, id) as Promise<AttendanceModification>
  },

  // IDで取得
  async findById(
    db: D1Database,
    id: string
  ): Promise<AttendanceModification | null> {
    const result = await db
      .prepare('SELECT * FROM attendance_modifications WHERE id = ?')
      .bind(id)
      .first<AttendanceModification>()
    return result || null
  },

  // 勤怠IDで取得
  async findByAttendanceId(
    db: D1Database,
    attendanceId: string
  ): Promise<AttendanceModification[]> {
    const result = await db
      .prepare(
        `SELECT m.*, u.name as modifier_name
         FROM attendance_modifications m
         JOIN users u ON m.modified_by = u.id
         WHERE m.attendance_id = ?
         ORDER BY m.modified_at DESC`
      )
      .bind(attendanceId)
      .all<AttendanceModification & { modifier_name: string }>()
    return result.results
  },
}

// 有給トランザクションクエリ
export const paidLeaveQueries = {
  // 有給付与・消化記録作成
  async create(
    db: D1Database,
    data: {
      user_id: string
      amount: number
      transaction_type: PaidLeaveTransactionType
      date: string
    }
  ): Promise<PaidLeaveTransaction> {
    const id = generateId()
    const now = new Date().toISOString()

    await db
      .prepare(
        `INSERT INTO paid_leave_transactions (id, user_id, amount, transaction_type, date, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(id, data.user_id, data.amount, data.transaction_type, data.date, now)
      .run()

    // ユーザーの有給残高更新
    const user = await userQueries.findById(db, data.user_id)
    if (user) {
      const newBalance =
        data.transaction_type === 'grant'
          ? user.paid_leave_balance + data.amount
          : user.paid_leave_balance - data.amount
      await userQueries.updatePaidLeaveBalance(db, data.user_id, newBalance)
    }

    return this.findById(db, id) as Promise<PaidLeaveTransaction>
  },

  // IDで取得
  async findById(
    db: D1Database,
    id: string
  ): Promise<PaidLeaveTransaction | null> {
    const result = await db
      .prepare('SELECT * FROM paid_leave_transactions WHERE id = ?')
      .bind(id)
      .first<PaidLeaveTransaction>()
    return result || null
  },

  // ユーザーの有給履歴取得
  async findByUserId(
    db: D1Database,
    userId: string
  ): Promise<PaidLeaveTransaction[]> {
    const result = await db
      .prepare(
        `SELECT * FROM paid_leave_transactions
         WHERE user_id = ?
         ORDER BY date DESC, created_at DESC`
      )
      .bind(userId)
      .all<PaidLeaveTransaction>()
    return result.results
  },
}
