import { useState } from 'react';
import {
  FileSpreadsheet,
  FolderOpen,
  CalendarDays,
  ArrowUpRight,
  Trash2,
  CloudUpload,
  Plus,
  RefreshCw,
  FileText,
  Link2,
} from 'lucide-react';
import {
  CalendarEventItem,
  DriveFileSummary,
  Employee,
  SHIFT_DEFINITIONS,
  ShiftName,
  WorkspaceSetup,
} from '../types';
import {
  buildShiftDateRange,
  extractSpreadsheetId,
  formatBytes,
  getTodayISO,
  inferCurrentShift,
} from '../utils/dateAndImage';

interface IntegrationsViewProps {
  workspace: WorkspaceSetup | null;
  employees: Employee[];
  driveReports: DriveFileSummary[];
  availableSheets: DriveFileSummary[];
  calendarEvents: CalendarEventItem[];
  isRefreshing: boolean;
  onRefreshAll: () => void;
  onConnectExistingSheet: (spreadsheetId: string) => void;
  onCreateNewSheet: () => void;
  onSavePdfToDrive: () => void;
  onCreateShiftEvent: (payload: {
    summary: string;
    description: string;
    startISO: string;
    endISO: string;
  }) => void;
  onDeleteCalendarEvent: (event: CalendarEventItem) => void;
  onDeleteDriveReport: (file: DriveFileSummary) => void;
}

export function IntegrationsView({
  workspace,
  employees,
  driveReports,
  availableSheets,
  calendarEvents,
  isRefreshing,
  onRefreshAll,
  onConnectExistingSheet,
  onCreateNewSheet,
  onSavePdfToDrive,
  onCreateShiftEvent,
  onDeleteCalendarEvent,
  onDeleteDriveReport,
}: IntegrationsViewProps) {
  const [sheetInput, setSheetInput] = useState('');
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [shiftDate, setShiftDate] = useState(() => getTodayISO());
  const [shiftName, setShiftName] = useState<ShiftName>(() => inferCurrentShift());
  const [selectedEmployee, setSelectedEmployee] = useState('ALL');
  const [shiftNote, setShiftNote] = useState('');

  const handleAttachSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetInput);
    if (!id || id.length < 15) {
      setSheetError('Please paste a valid Google Sheets URL or spreadsheet ID.');
      return;
    }
    setSheetError(null);
    onConnectExistingSheet(id);
    setSheetInput('');
  };

  const handleScheduleShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shiftDate) return;
    const { startISO, endISO } = buildShiftDateRange(shiftDate, shiftName);
    const emp = employees.find((item) => item.employeeCode === selectedEmployee);
    const summary = emp
      ? `${shiftName} Shift — ${emp.name} (${emp.role})`
      : `${shiftName} Shift Roster — Haider Jamal Filling Station`;
    const description = [
      `Shift Window: ${SHIFT_DEFINITIONS[shiftName].label}`,
      emp ? `Assigned Staff: ${emp.name} (${emp.employeeCode}) · ${emp.role}` : `Total Active Staff: ${employees.filter((x) => x.status === 'Active').length}`,
      shiftNote.trim() ? `Notes: ${shiftNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    onCreateShiftEvent({ summary, description, startISO, endISO });
    setShiftNote('');
  };

  const formatEventTime = (ev: CalendarEventItem) => {
    if (ev.start?.dateTime) {
      return new Date(ev.start.dateTime).toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (ev.start?.date) return ev.start.date;
    return '—';
  };

  return (
    <div className="animate-panel space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCE1E8] pb-5 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-[#64748B]">
            Google Workspace Connections
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0F1E2E]">
            Drive, Sheets & Calendar
          </h2>
          <p className="mt-1 text-base text-[#475569]">
            Manage your connected attendance spreadsheet, PDF report archive, and shift calendar events.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshAll}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50 md:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Sync All Services
        </button>
      </div>

      {/* Connected Google Sheet Card */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#0D7A5F]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F1E2E]">
                {workspace?.spreadsheetName || 'No spreadsheet attached'}
              </h3>
              {workspace ? (
                <p className="mt-1 text-xs text-[#6B7280]">
                  Tabs: <span className="font-mono">{workspace.attendanceSheetName}</span> ·{' '}
                  <span className="font-mono">{workspace.employeesSheetName}</span>
                </p>
              ) : (
                <p className="mt-1 text-xs text-[#6B7280]">Connect or create a spreadsheet to start syncing.</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {workspace?.spreadsheetUrl && (
              <a
                href={workspace.spreadsheetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB]"
              >
                Open in Google Sheets
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onCreateNewSheet}
              className="whitespace-nowrap rounded-lg bg-[#0F1E2E] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3349]"
            >
              Create New Sheet
            </button>
          </div>
        </div>

        <form onSubmit={handleAttachSheet} className="mt-5 flex flex-col gap-2 border-t border-[#F3F4F6] pt-4 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={sheetInput}
              onChange={(e) => setSheetInput(e.target.value)}
              placeholder="Paste existing Google Sheet URL or ID to connect..."
              className="w-full rounded-lg border border-[#D1D5DB] py-2 pl-9 pr-3 text-sm text-[#111827] focus:border-[#0D7A5F] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-[#F9FAFB]"
          >
            Connect Sheet
          </button>
        </form>
        {sheetError && <p className="mt-2 text-xs text-[#B91C1C]">{sheetError}</p>}

        {availableSheets.length > 1 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-[#6B7280]">Other spreadsheets accessible by this app:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {availableSheets
                .filter((s) => s.id !== workspace?.spreadsheetId)
                .slice(0, 6)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onConnectExistingSheet(s.id)}
                    className="whitespace-nowrap rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
                  >
                    Switch to: {s.name}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Drive Reports + Google Calendar Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Google Drive PDF Reports */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-6">
          <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#0F1E2E]">
                <FolderOpen className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F1E2E]">
                  Google Drive PDF Archive
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Saved inside Haider Jamal Filling Station - Attendance / PDF Reports
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSavePdfToDrive}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0D7A5F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0A624C]"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Save PDF
            </button>
          </div>

          <div className="mt-4 divide-y divide-[#F3F4F6]">
            {driveReports.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7280]">
                No PDF reports saved to Google Drive yet.
              </p>
            ) : (
              driveReports.map((file) => (
                <div key={file.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7A5F]" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#111827]">{file.name}</div>
                      <div className="text-xs text-[#6B7280] tabular-nums">
                        {formatBytes(file.size)}
                        {file.createdTime
                          ? ` · ${new Date(file.createdTime).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                        aria-label={`Open ${file.name} in Drive`}
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteDriveReport(file)}
                      className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                      aria-label={`Delete ${file.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Google Calendar Shift Scheduler & Feed */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 lg:col-span-6">
          <div className="flex items-start gap-3 border-b border-[#E5E7EB] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#0D7A5F]">
              <CalendarDays className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F1E2E]">
                Google Calendar Shifts & Events
              </h3>
              <p className="text-xs text-[#6B7280]">
                Schedule employee shifts and view live station events on your primary calendar.
              </p>
            </div>
          </div>

          <form onSubmit={handleScheduleShift} className="mt-4 space-y-3 border-b border-[#F3F4F6] pb-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#374151]">Date</label>
                <input
                  type="date"
                  value={shiftDate}
                  onChange={(e) => setShiftDate(e.target.value)}
                  required
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151]">Shift</label>
                <select
                  value={shiftName}
                  onChange={(e) => setShiftName(e.target.value as ShiftName)}
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                >
                  {(Object.keys(SHIFT_DEFINITIONS) as ShiftName[]).map((s) => (
                    <option key={s} value={s}>
                      {s} ({SHIFT_DEFINITIONS[s].label})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#374151]">Assignee</label>
                <select
                  value={selectedEmployee}
                  onChange={(e) => setSelectedEmployee(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                >
                  <option value="ALL">Entire Station Shift</option>
                  {employees.map((emp) => (
                    <option key={emp.employeeCode} value={emp.employeeCode}>
                      {emp.name} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151]">Note</label>
                <input
                  type="text"
                  value={shiftNote}
                  onChange={(e) => setShiftNote(e.target.value)}
                  placeholder="Optional duty note"
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F1E2E] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3349]"
            >
              <Plus className="h-3.5 w-3.5" />
              Schedule on Calendar
            </button>
          </form>

          <div className="mt-3 max-h-72 divide-y divide-[#F3F4F6] overflow-y-auto">
            {calendarEvents.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6B7280]">
                No calendar events found in the current window.
              </p>
            ) : (
              calendarEvents.map((ev) => (
                <div key={ev.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#111827]">{ev.summary}</div>
                    <div className="mt-0.5 text-xs text-[#6B7280] tabular-nums">
                      {formatEventTime(ev)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {ev.htmlLink && (
                      <a
                        href={ev.htmlLink}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                        aria-label={`Open ${ev.summary} in Google Calendar`}
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteCalendarEvent(ev)}
                      className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                      aria-label={`Delete ${ev.summary}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
