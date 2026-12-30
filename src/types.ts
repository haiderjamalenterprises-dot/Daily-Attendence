export type ShiftName = 'Day' | 'Night';

export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'Half Day' | 'On Leave';

export type CheckMethod = 'Quick Check-In' | 'Manual Entry';

export interface ShiftDefinition {
  name: ShiftName;
  label: string;
  start: string; // HH:mm 24h
  end: string;   // HH:mm 24h
  graceMinutes: number;
}

export const SHIFT_DEFINITIONS: Record<ShiftName, ShiftDefinition> = {
  Day: { name: 'Day', label: '08:00 AM – 07:00 PM', start: '08:00', end: '19:00', graceMinutes: 15 },
  Night: { name: 'Night', label: '07:00 PM – 08:00 AM', start: '19:00', end: '08:00', graceMinutes: 15 },
};

export const EMPLOYEE_ROLES = [
  'Station Manager',
  'Shift Supervisor',
  'Fuel Attendant',
  'Cashier',
  'Lubricant Specialist',
  'Security Guard',
  'Maintenance Tech',
  'Cleaner',
] as const;

export interface Employee {
  employeeCode: string;
  name: string;
  role: string;
  shift: ShiftName;
  phone: string;
  hourlyRate: number;
  status: 'Active' | 'Inactive';
  drivePhotoFileId: string;
  createdAt: string;
  rowIndex?: number; // 1-based sheet row index
}

export interface AttendanceRecord {
  recordId: string;
  date: string; // YYYY-MM-DD
  employeeCode: string;
  employeeName: string;
  role: string;
  shift: ShiftName;
  checkIn: string;  // HH:mm or ''
  checkOut: string; // HH:mm or ''
  hours: number;
  status: AttendanceStatus;
  method: CheckMethod | string;
  confidence: number | null;
  notes: string;
  calendarEventId: string;
  rowIndex?: number; // 1-based sheet row index
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  createdTime?: string;
  modifiedTime?: string;
  size?: string;
}

export interface WorkspaceSetup {
  folderId: string;
  photosFolderId: string;
  reportsFolderId: string;
  spreadsheetId: string;
  spreadsheetName: string;
  spreadsheetUrl: string;
  attendanceSheetName: string;
  employeesSheetName: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  htmlLink?: string;
  location?: string;
}

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}

export type ActiveView = 'overview' | 'checkin' | 'ledger' | 'employees' | 'integrations';
