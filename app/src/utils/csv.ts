import type { AttendanceWithBreaks, CsvRow, User } from '../types'
import { leaveTypeLabels } from '../types'
import {
  calculateActualWorkMinutes,
  minutesToHourMinute,
} from './time'

// CSVデータを生成
export function generateCsvRows(
  attendances: (AttendanceWithBreaks & { user: User })[]
): CsvRow[] {
  return attendances.map((attendance) => {
    const { workMinutes, breakMinutes } = calculateActualWorkMinutes(
      attendance.clock_in,
      attendance.clock_out,
      attendance.breaks,
      attendance.leave_type
    )

    // 中抜けを最大5つまで展開
    const breaks = attendance.breaks.slice(0, 5)
    const breakData: Record<string, string> = {}
    for (let i = 0; i < 5; i++) {
      const b = breaks[i]
      breakData[`break${i + 1}_start`] = b?.break_start || ''
      breakData[`break${i + 1}_end`] = b?.break_end || ''
    }

    // 修正理由を備考欄に連結
    const remarks = (attendance.modifications || [])
      .map((m) => `${m.field_name}: ${m.reason}`)
      .join('\n')

    return {
      employee_id: attendance.user.employee_id,
      name: attendance.user.name,
      date: attendance.date,
      clock_in: attendance.clock_in || '',
      clock_out: attendance.clock_out || '',
      break1_start: breakData['break1_start'],
      break1_end: breakData['break1_end'],
      break2_start: breakData['break2_start'],
      break2_end: breakData['break2_end'],
      break3_start: breakData['break3_start'],
      break3_end: breakData['break3_end'],
      break4_start: breakData['break4_start'],
      break4_end: breakData['break4_end'],
      break5_start: breakData['break5_start'],
      break5_end: breakData['break5_end'],
      actual_work_time:
        workMinutes > 0 ? minutesToHourMinute(workMinutes) : '',
      break_time:
        breakMinutes > 0 ? minutesToHourMinute(breakMinutes) : '',
      leave_type:
        attendance.leave_type !== 'none'
          ? leaveTypeLabels[attendance.leave_type]
          : '',
      remarks,
    }
  })
}

// CSVヘッダー
const CSV_HEADERS = [
  '社員ID',
  '氏名',
  '日付',
  '出勤時刻',
  '退勤時刻',
  '中抜け1開始',
  '中抜け1終了',
  '中抜け2開始',
  '中抜け2終了',
  '中抜け3開始',
  '中抜け3終了',
  '中抜け4開始',
  '中抜け4終了',
  '中抜け5開始',
  '中抜け5終了',
  '実労働時間',
  '休憩時間',
  '休暇区分',
  '備考',
]

// CSVエスケープ
function escapeCsvValue(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

// CSV文字列を生成
export function generateCsvString(rows: CsvRow[]): string {
  const lines: string[] = [CSV_HEADERS.join(',')]

  for (const row of rows) {
    const values = [
      row.employee_id,
      row.name,
      row.date,
      row.clock_in,
      row.clock_out,
      row.break1_start,
      row.break1_end,
      row.break2_start,
      row.break2_end,
      row.break3_start,
      row.break3_end,
      row.break4_start,
      row.break4_end,
      row.break5_start,
      row.break5_end,
      row.actual_work_time,
      row.break_time,
      row.leave_type,
      row.remarks,
    ].map(escapeCsvValue)

    lines.push(values.join(','))
  }

  // BOM付きUTF-8
  return '\uFEFF' + lines.join('\r\n')
}
