import {
  AttendanceRecord,
  AttendanceStatus,
  CalendarEventItem,
  CheckMethod,
  DriveFileSummary,
  Employee,
  ShiftName,
  WorkspaceSetup,
} from '../types';
import { dataUrlToBlob, ORGANIZATION_NAME } from '../utils/dateAndImage';

export const DRIVE_FOLDER_NAME = `${ORGANIZATION_NAME} - Attendance`;
export const DRIVE_PHOTOS_FOLDER_NAME = 'Employee Photos';
export const DRIVE_REPORTS_FOLDER_NAME = 'PDF Reports';
export const DEFAULT_SPREADSHEET_TITLE = `${ORGANIZATION_NAME} - Attendance Ledger`;

export const ATTENDANCE_HEADERS = [
  'Record ID',
  'Date',
  'Employee Code',
  'Employee Name',
  'Role',
  'Shift',
  'Check-In',
  'Check-Out',
  'Hours',
  'Status',
  'Method',
  'Confidence (%)',
  'Notes',
  'Calendar Event ID',
];

export const EMPLOYEES_HEADERS = [
  'Employee Code',
  'Full Name',
  'Role',
  'Shift',
  'Phone',
  'Hourly Rate (PKR)',
  'Status',
  'Drive Photo File ID',
  'Created At',
];

export class AuthExpiredError extends Error {
  constructor(message = 'Google session expired. Please sign in again.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

async function wsFetch<T = unknown>(
  url: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !(init.body instanceof Blob) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    throw new AuthExpiredError();
  }

  if (res.status === 204) {
    return undefined as T;
  }

  if (!res.ok) {
    let errText = `Google API request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error?.message) {
        errText = json.error.message;
      }
    } catch {
      // Keep status message
    }
    throw new Error(errText);
  }

  return res.json() as Promise<T>;
}

function escapeQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// =============================================================================
// GOOGLE DRIVE HELPERS
// =============================================================================

async function findFolderByName(
  token: string,
  name: string,
  parentId?: string
): Promise<DriveFileSummary | null> {
  const clauses = [
    `name = '${escapeQueryValue(name)}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    'trashed = false',
  ];
  if (parentId) {
    clauses.push(`'${parentId}' in parents`);
  }
  const q = encodeURIComponent(clauses.join(' and '));
  const data = await wsFetch<{ files: DriveFileSummary[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink,createdTime,modifiedTime)&pageSize=10`,
    token
  );
  return data.files?.[0] || null;
}

async function createFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<DriveFileSummary> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) body.parents = [parentId];
  return wsFetch<DriveFileSummary>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink,createdTime,modifiedTime',
    token,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

async function ensureFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<DriveFileSummary> {
  const existing = await findFolderByName(token, name, parentId);
  if (existing) return existing;
  return createFolder(token, name, parentId);
}

export async function listDriveFolderFiles(
  token: string,
  folderId: string
): Promise<DriveFileSummary[]> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const data = await wsFetch<{ files: DriveFileSummary[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink,createdTime,modifiedTime,size)&orderBy=createdTime desc&pageSize=100`,
    token
  );
  return data.files || [];
}

export async function listAppSpreadsheets(token: string): Promise<DriveFileSummary[]> {
  const q = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const data = await wsFetch<{ files: DriveFileSummary[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink,createdTime,modifiedTime)&orderBy=modifiedTime desc&pageSize=25`,
    token
  );
  return data.files || [];
}

export async function uploadFileToDrive(
  token: string,
  folderId: string,
  fileName: string,
  blob: Blob,
  mimeType: string
): Promise<DriveFileSummary> {
  const metadata = {
    name: fileName,
    parents: [folderId],
    mimeType,
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  return wsFetch<DriveFileSummary>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,createdTime,modifiedTime,size',
    token,
    {
      method: 'POST',
      body: form,
    }
  );
}

export async function uploadEmployeePhoto(
  token: string,
  photosFolderId: string,
  employeeCode: string,
  dataUrl: string
): Promise<string> {
  const blob = dataUrlToBlob(dataUrl);
  const safeCode = employeeCode.replace(/[^a-zA-Z0-9_-]/g, '_');
  const uploaded = await uploadFileToDrive(
    token,
    photosFolderId,
    `${safeCode}_${Date.now()}.jpg`,
    blob,
    'image/jpeg'
  );
  return uploaded.id;
}

export async function downloadDriveFileAsDataUrl(
  token: string,
  fileId: string
): Promise<string> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.status === 401) throw new AuthExpiredError();
  if (!res.ok) throw new Error(`Unable to fetch Drive image (${res.status}).`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read Drive image blob.'));
    reader.readAsDataURL(blob);
  });
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  if (!fileId) return;
  await wsFetch<void>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    { method: 'DELETE' }
  );
}

// =============================================================================
// GOOGLE SHEETS HELPERS
// =============================================================================

interface SheetMetadataResponse {
  spreadsheetId: string;
  properties: { title: string };
  spreadsheetUrl: string;
  sheets: Array<{
    properties: {
      sheetId: number;
      title: string;
      index: number;
    };
  }>;
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<SheetMetadataResponse> {
  return wsFetch<SheetMetadataResponse>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title,index)`,
    token
  );
}

async function moveFileIntoFolder(
  token: string,
  fileId: string,
  folderId: string
): Promise<void> {
  const current = await wsFetch<{ parents?: string[] }>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents`,
    token
  );
  const removeParents = (current.parents || []).filter((p) => p !== folderId).join(',');
  const qs = removeParents
    ? `?addParents=${encodeURIComponent(folderId)}&removeParents=${encodeURIComponent(removeParents)}`
    : `?addParents=${encodeURIComponent(folderId)}`;
  await wsFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}${qs}`, token, {
    method: 'PATCH',
    body: JSON.stringify({}),
  });
}

export async function createAttendanceSpreadsheet(
  token: string,
  folderId: string,
  title = DEFAULT_SPREADSHEET_TITLE
): Promise<WorkspaceSetup> {
  const created = await wsFetch<SheetMetadataResponse>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title },
        sheets: [
          {
            properties: {
              title: 'Attendance',
              gridProperties: { frozenRowCount: 1, columnCount: ATTENDANCE_HEADERS.length },
            },
          },
          {
            properties: {
              title: 'Employees',
              gridProperties: { frozenRowCount: 1, columnCount: EMPLOYEES_HEADERS.length },
            },
          },
        ],
      }),
    }
  );

  // Move into dedicated Drive folder
  try {
    await moveFileIntoFolder(token, created.spreadsheetId, folderId);
  } catch (err) {
    console.warn('Could not move spreadsheet into folder:', err);
  }

  // Write headers + clean formatting
  await ensureTabHeaders(token, created.spreadsheetId, 'Attendance', ATTENDANCE_HEADERS);
  await ensureTabHeaders(token, created.spreadsheetId, 'Employees', EMPLOYEES_HEADERS);

  // Subtle header styling
  const attendanceSheetId = created.sheets.find((s) => s.properties.title === 'Attendance')?.properties.sheetId;
  const employeesSheetId = created.sheets.find((s) => s.properties.title === 'Employees')?.properties.sheetId;
  const requests: unknown[] = [];

  for (const sheetId of [attendanceSheetId, employeesSheetId]) {
    if (sheetId === undefined) continue;
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.059, green: 0.118, blue: 0.18 }, // #0F1E2E
            textFormat: {
              bold: true,
              foregroundColor: { red: 1, green: 1, blue: 1 },
            },
            horizontalAlignment: 'LEFT',
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
      },
    });
  }

  if (requests.length > 0) {
    await wsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }

  const photosFolder = await ensureFolder(token, DRIVE_PHOTOS_FOLDER_NAME, folderId);
  const reportsFolder = await ensureFolder(token, DRIVE_REPORTS_FOLDER_NAME, folderId);

  return {
    folderId,
    photosFolderId: photosFolder.id,
    reportsFolderId: reportsFolder.id,
    spreadsheetId: created.spreadsheetId,
    spreadsheetName: created.properties.title,
    spreadsheetUrl: created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    attendanceSheetName: 'Attendance',
    employeesSheetName: 'Employees',
  };
}

async function ensureTabExists(
  token: string,
  spreadsheetId: string,
  preferredTitle: string,
  fallbackIndex?: number
): Promise<string> {
  const meta = await getSpreadsheetMetadata(token, spreadsheetId);
  const exact = meta.sheets.find((s) => s.properties.title.toLowerCase() === preferredTitle.toLowerCase());
  if (exact) return exact.properties.title;

  if (fallbackIndex !== undefined && meta.sheets[fallbackIndex]) {
    // Only reuse if explicitly connecting an existing sheet — still better to add named tab
  }

  await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: preferredTitle,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          },
        ],
      }),
    }
  );
  return preferredTitle;
}

async function ensureTabHeaders(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  headers: string[]
): Promise<void> {
  const range = encodeURIComponent(`'${sheetName}'!A1:${String.fromCharCode(64 + headers.length)}1`);
  const existing = await wsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token
  );
  if (!existing.values || existing.values.length === 0 || existing.values[0].length === 0) {
    await wsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [headers] }),
      }
    );
  }
}

export async function initializeOrDiscoverWorkspace(
  token: string,
  preferredSpreadsheetId?: string
): Promise<WorkspaceSetup> {
  const rootFolder = await ensureFolder(token, DRIVE_FOLDER_NAME);
  const photosFolder = await ensureFolder(token, DRIVE_PHOTOS_FOLDER_NAME, rootFolder.id);
  const reportsFolder = await ensureFolder(token, DRIVE_REPORTS_FOLDER_NAME, rootFolder.id);

  if (preferredSpreadsheetId) {
    try {
      return await attachExistingSpreadsheet(
        token,
        rootFolder.id,
        photosFolder.id,
        reportsFolder.id,
        preferredSpreadsheetId
      );
    } catch (err) {
      if (err instanceof AuthExpiredError) throw err;
      console.warn('Preferred spreadsheet unavailable, searching Drive:', err);
    }
  }

  // Search for existing spreadsheets inside root folder
  const folderFiles = await listDriveFolderFiles(token, rootFolder.id);
  const existingSheet = folderFiles.find(
    (f) => f.mimeType === 'application/vnd.google-apps.spreadsheet'
  );

  if (existingSheet) {
    return attachExistingSpreadsheet(
      token,
      rootFolder.id,
      photosFolder.id,
      reportsFolder.id,
      existingSheet.id
    );
  }

  // Auto-create fresh structured spreadsheet for Haider Jamal Filling Station
  return createAttendanceSpreadsheet(token, rootFolder.id, DEFAULT_SPREADSHEET_TITLE);
}

export async function attachExistingSpreadsheet(
  token: string,
  folderId: string,
  photosFolderId: string,
  reportsFolderId: string,
  spreadsheetId: string
): Promise<WorkspaceSetup> {
  const meta = await getSpreadsheetMetadata(token, spreadsheetId);
  // Inspect actual tabs dynamically — never hardcode "Sheet1"
  const attendanceSheetName = await ensureTabExists(token, spreadsheetId, 'Attendance');
  const employeesSheetName = await ensureTabExists(token, spreadsheetId, 'Employees');

  await ensureTabHeaders(token, spreadsheetId, attendanceSheetName, ATTENDANCE_HEADERS);
  await ensureTabHeaders(token, spreadsheetId, employeesSheetName, EMPLOYEES_HEADERS);

  return {
    folderId,
    photosFolderId,
    reportsFolderId,
    spreadsheetId: meta.spreadsheetId,
    spreadsheetName: meta.properties.title,
    spreadsheetUrl: meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`,
    attendanceSheetName,
    employeesSheetName,
  };
}

// =============================================================================
// EMPLOYEES SHEET CRUD
// =============================================================================

export async function fetchEmployees(
  token: string,
  setup: WorkspaceSetup
): Promise<Employee[]> {
  const range = encodeURIComponent(`'${setup.employeesSheetName}'!A2:I500`);
  const data = await wsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(setup.spreadsheetId)}/values/${range}`,
    token
  );
  const rows = data.values || [];
  return rows
    .map((row, idx) => ({
      employeeCode: (row[0] || '').trim(),
      name: (row[1] || '').trim(),
      role: (row[2] || 'Fuel Attendant').trim(),
      shift: (row[3] === 'Night' ? 'Night' : 'Day') as ShiftName,
      phone: (row[4] || '').trim(),
      hourlyRate: Number(row[5]) || 0,
      status: (row[6] === 'Inactive' ? 'Inactive' : 'Active') as 'Active' | 'Inactive',
      drivePhotoFileId: (row[7] || '').trim(),
      createdAt: (row[8] || '').trim(),
      rowIndex: idx + 2,
    }))
    .filter((e) => e.employeeCode && e.name);
}

export async function appendEmployeeRow(
  token: string,
  setup: WorkspaceSetup,
  employee: Employee
): Promise<void> {
  const range = encodeURIComponent(`'${setup.employeesSheetName}'!A:I`);
  await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(setup.spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            employee.employeeCode,
            employee.name,
            employee.role,
            employee.shift,
            employee.phone,
            employee.hourlyRate,
            employee.status,
            employee.drivePhotoFileId,
            employee.createdAt,
          ],
        ],
      }),
    }
  );
}

export async function updateEmployeeRow(
  token: string,
  setup: WorkspaceSetup,
  employee: Employee
): Promise<void> {
  if (!employee.rowIndex) throw new Error('Missing spreadsheet row index for employee update.');
  const range = encodeURIComponent(`'${setup.employeesSheetName}'!A${employee.rowIndex}:I${employee.rowIndex}`);
  await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(setup.spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            employee.employeeCode,
            employee.name,
            employee.role,
            employee.shift,
            employee.phone,
            employee.hourlyRate,
            employee.status,
            employee.drivePhotoFileId,
            employee.createdAt,
          ],
        ],
      }),
    }
  );
}

async function deleteSheetRow(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  rowIndex: number
): Promise<void> {
  const meta = await getSpreadsheetMetadata(token, spreadsheetId);
  const sheet = meta.sheets.find((s) => s.properties.title === sheetName);
  if (!sheet) throw new Error(`Sheet tab "${sheetName}" not found.`);

  await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: sheet.properties.sheetId,
                dimension: 'ROWS',
                startIndex: rowIndex - 1,
                endIndex: rowIndex,
              },
            },
          },
        ],
      }),
    }
  );
}

export async function deleteEmployeeRow(
  token: string,
  setup: WorkspaceSetup,
  rowIndex: number
): Promise<void> {
  await deleteSheetRow(token, setup.spreadsheetId, setup.employeesSheetName, rowIndex);
}

// =============================================================================
// ATTENDANCE SHEET CRUD
// =============================================================================

export async function fetchAttendanceRecords(
  token: string,
  setup: WorkspaceSetup
): Promise<AttendanceRecord[]> {
  const range = encodeURIComponent(`'${setup.attendanceSheetName}'!A2:N2000`);
  const data = await wsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(setup.spreadsheetId)}/values/${range}`,
    token
  );
  const rows = data.values || [];
  return rows
    .map((row, idx) => ({
      recordId: (row[0] || `ROW-${idx + 2}`).trim(),
      date: (row[1] || '').trim(),
      employeeCode: (row[2] || '').trim(),
      employeeName: (row[3] || '').trim(),
      role: (row[4] || '').trim(),
      shift: (row[5] === 'Night' ? 'Night' : 'Day') as ShiftName,
      checkIn: (row[6] || '').trim(),
      checkOut: (row[7] || '').trim(),
      hours: Number(row[8]) || 0,
      status: (['Present', 'Late', 'Absent', 'Half Day', 'On Leave'].includes(row[9])
        ? row[9]
        : 'Present') as AttendanceStatus,
      method: (row[10] || 'Manual Entry').trim(),
      confidence: row[11] !== undefined && row[11] !== '' ? Number(row[11]) : null,
      notes: (row[12] || '').trim(),
      calendarEventId: (row[13] || '').trim(),
      rowIndex: idx + 2,
    }))
    .filter((r) => r.date && r.employeeName);
}

export async function appendAttendanceRow(
  token: string,
  setup: WorkspaceSetup,
  record: AttendanceRecord
): Promise<void> {
  const range = encodeURIComponent(`'${setup.attendanceSheetName}'!A:N`);
  await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(setup.spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            record.recordId,
            record.date,
            record.employeeCode,
            record.employeeName,
            record.role,
            record.shift,
            record.checkIn,
            record.checkOut,
            record.hours,
            record.status,
            record.method,
            record.confidence !== null ? Math.round(record.confidence) : '',
            record.notes,
            record.calendarEventId,
          ],
        ],
      }),
    }
  );
}

export async function updateAttendanceRow(
  token: string,
  setup: WorkspaceSetup,
  record: AttendanceRecord
): Promise<void> {
  if (!record.rowIndex) throw new Error('Missing spreadsheet row index for attendance update.');
  const range = encodeURIComponent(`'${setup.attendanceSheetName}'!A${record.rowIndex}:N${record.rowIndex}`);
  await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(setup.spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            record.recordId,
            record.date,
            record.employeeCode,
            record.employeeName,
            record.role,
            record.shift,
            record.checkIn,
            record.checkOut,
            record.hours,
            record.status,
            record.method,
            record.confidence !== null ? Math.round(record.confidence) : '',
            record.notes,
            record.calendarEventId,
          ],
        ],
      }),
    }
  );
}

export async function deleteAttendanceRow(
  token: string,
  setup: WorkspaceSetup,
  rowIndex: number
): Promise<void> {
  await deleteSheetRow(token, setup.spreadsheetId, setup.attendanceSheetName, rowIndex);
}

// =============================================================================
// GOOGLE CALENDAR CRUD
// =============================================================================

export async function listCalendarEvents(
  token: string,
  timeMinISO?: string,
  timeMaxISO?: string
): Promise<CalendarEventItem[]> {
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50',
  });
  if (timeMinISO) params.set('timeMin', timeMinISO);
  if (timeMaxISO) params.set('timeMax', timeMaxISO);

  const data = await wsFetch<{ items?: CalendarEventItem[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    token
  );
  return data.items || [];
}

export async function createCalendarEvent(
  token: string,
  event: {
    summary: string;
    description?: string;
    startISO: string;
    endISO: string;
    location?: string;
  }
): Promise<CalendarEventItem> {
  return wsFetch<CalendarEventItem>(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: event.summary,
        description: event.description || '',
        location: event.location || ORGANIZATION_NAME,
        start: { dateTime: event.startISO },
        end: { dateTime: event.endISO },
      }),
    }
  );
}

export async function deleteCalendarEvent(token: string, eventId: string): Promise<void> {
  if (!eventId) return;
  await wsFetch<void>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    token,
    { method: 'DELETE' }
  );
}
