import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  LayoutDashboard,
  LogIn,
  Table2,
  Users,
  CalendarDays,
  Fuel,
  LogOut,
  Menu,
  X,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  ActiveView,
  AttendanceRecord,
  CalendarEventItem,
  ConfirmDialogState,
  DriveFileSummary,
  Employee,
  WorkspaceSetup,
} from './types';
import { googleSignIn, initAuth, logout } from './services/authService';
import {
  AuthExpiredError,
  appendAttendanceRow,
  appendEmployeeRow,
  attachExistingSpreadsheet,
  createAttendanceSpreadsheet,
  createCalendarEvent,
  deleteAttendanceRow,
  deleteCalendarEvent,
  deleteDriveFile,
  deleteEmployeeRow,
  fetchAttendanceRecords,
  fetchEmployees,
  initializeOrDiscoverWorkspace,
  listAppSpreadsheets,
  listCalendarEvents,
  listDriveFolderFiles,
  updateAttendanceRow,
  updateEmployeeRow,
  uploadFileToDrive,
} from './services/googleWorkspace';
import { buildAttendancePdf, downloadAttendancePdf } from './services/pdfExport';
import { ORGANIZATION_NAME, buildShiftDateRange, getTodayISO } from './utils/dateAndImage';
import { SignedOutLanding } from './components/SignedOutLanding';
import { ConfirmModal } from './components/ConfirmModal';
import { OverviewView } from './components/OverviewView';
import { CheckInView } from './components/CheckInView';
import { AttendanceLedgerView } from './components/AttendanceLedgerView';
import { EmployeesView } from './components/EmployeesView';
import { IntegrationsView } from './components/IntegrationsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';

const NAV_ITEMS: Array<{ id: ActiveView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'checkin', label: 'Check-In / Out', icon: LogIn },
  { id: 'ledger', label: 'Attendance Sheet', icon: Table2 },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'integrations', label: 'Drive & Calendar', icon: CalendarDays },
];

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [workspace, setWorkspace] = useState<WorkspaceSetup | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [driveReports, setDriveReports] = useState<DriveFileSummary[]>([]);
  const [availableSheets, setAvailableSheets] = useState<DriveFileSummary[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [currentNow, setCurrentNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallback = 'Operation failed.') => {
      if (err instanceof AuthExpiredError) {
        setToken(null);
        setUser(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google session expired. Please sign in again to continue.');
        return;
      }
      const msg = err instanceof Error ? err.message : fallback;
      setBannerError(msg);
      showToast('error', msg);
    },
    [showToast]
  );

  const loadWorkspaceData = useCallback(
    async (accessToken: string, preferredSheetId?: string) => {
      setBannerError(null);
      try {
        const setup = await initializeOrDiscoverWorkspace(accessToken, preferredSheetId);
        setWorkspace(setup);

        try {
          window.localStorage.setItem('hjfs_sheet_id', setup.spreadsheetId);
        } catch {
          // Ignore storage errors
        }

        const timeMin = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const timeMax = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

        const [empList, attList, reportFiles, sheetsList, eventsList] = await Promise.all([
          fetchEmployees(accessToken, setup),
          fetchAttendanceRecords(accessToken, setup),
          listDriveFolderFiles(accessToken, setup.reportsFolderId),
          listAppSpreadsheets(accessToken),
          listCalendarEvents(accessToken, timeMin, timeMax).catch(() => []),
        ]);

        setEmployees(empList);
        setRecords(attList);
        setDriveReports(reportFiles.filter((f) => f.mimeType === 'application/pdf' || f.name.endsWith('.pdf')));
        setAvailableSheets(sheetsList);
        setCalendarEvents(eventsList);
      } catch (err) {
        handleApiError(err, 'Unable to load Google Workspace data.');
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setIsLoadingData(true);
        let preferredId: string | undefined;
        try {
          preferredId = window.localStorage.getItem('hjfs_sheet_id') || undefined;
        } catch {
          preferredId = undefined;
        }
        await loadWorkspaceData(result.accessToken, preferredId);
        setIsLoadingData(false);
      }
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setWorkspace(null);
    setEmployees([]);
    setRecords([]);
    setDriveReports([]);
    setCalendarEvents([]);
  };

  const handleRefreshAll = useCallback(async () => {
    if (!token) return;
    setIsRefreshing(true);
    try {
      await loadWorkspaceData(token, workspace?.spreadsheetId);
      showToast('success', 'Synced with Google Drive, Sheets, and Calendar.');
    } finally {
      setIsRefreshing(false);
    }
  }, [token, workspace?.spreadsheetId, loadWorkspaceData, showToast]);

  // ===========================================================================
  // WORKSPACE MUTATION HANDLERS (ALL REQUIRE EXPLICIT USER CONFIRMATION)
  // ===========================================================================

  const handleSaveEmployee = (employee: Employee, isEdit: boolean) => {
    if (!token || !workspace) return;
    setConfirmDialog({
      open: true,
      title: isEdit ? `Update employee "${employee.name}"?` : `Add "${employee.name}" to roster?`,
      description: isEdit
        ? `This will update row ${employee.rowIndex} in the "${workspace.employeesSheetName}" tab of your Google Sheet.`
        : `This will add a new row to "${workspace.employeesSheetName}" in Google Sheets.`,
      details: [
        `Code: ${employee.employeeCode}`,
        `Role: ${employee.role} · Shift: ${employee.shift}`,
      ],
      confirmLabel: isEdit ? 'Update Employee' : 'Add Employee',
      tone: 'primary',
      onConfirm: async () => {
        try {
          if (isEdit) {
            await updateEmployeeRow(token, workspace, employee);
          } else {
            await appendEmployeeRow(token, workspace, employee);
          }
          const fresh = await fetchEmployees(token, workspace);
          setEmployees(fresh);
          showToast('success', `${employee.name} saved to Google Sheets.`);
        } catch (err) {
          handleApiError(err, 'Failed to save employee.');
        }
      },
    });
  };

  const handleDeleteEmployee = (employee: Employee) => {
    if (!token || !workspace || !employee.rowIndex) return;
    setConfirmDialog({
      open: true,
      title: `Remove "${employee.name}" from roster?`,
      description: `This will permanently delete row ${employee.rowIndex} from the "${workspace.employeesSheetName}" tab in Google Sheets.`,
      details: [
        `${employee.employeeCode} · ${employee.name} (${employee.role})`,
        'Past attendance rows in the Attendance tab will remain preserved.',
      ],
      confirmLabel: 'Delete Employee',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await deleteEmployeeRow(token, workspace, employee.rowIndex!);
          const fresh = await fetchEmployees(token, workspace);
          setEmployees(fresh);
          showToast('success', `Removed ${employee.name} from roster.`);
        } catch (err) {
          handleApiError(err, 'Failed to delete employee.');
        }
      },
    });
  };

  const handleQuickCheckInOut = (
    record: AttendanceRecord,
    action: 'checkin' | 'checkout',
    syncCalendar: boolean
  ) => {
    if (!token || !workspace) return;
    const isCheckout = action === 'checkout';

    setConfirmDialog({
      open: true,
      title: isCheckout
        ? `Check out ${record.employeeName}?`
        : `Check in ${record.employeeName}?`,
      description: isCheckout
        ? `Updates row ${record.rowIndex} in "${workspace.attendanceSheetName}" with check-out time and total worked hours${
            syncCalendar ? ', and logs an event on Google Calendar' : ''
          }.`
        : `Saves a new check-in entry for ${record.employeeName} in "${workspace.attendanceSheetName}"${
            syncCalendar ? ' and creates an event on Google Calendar' : ''
          }.`,
      details: [
        `Date: ${record.date} · Shift: ${record.shift}`,
        `Check-In: ${record.checkIn || '—'} · Check-Out: ${record.checkOut || '—'} · Hours: ${record.hours.toFixed(2)}`,
        `Status: ${record.status}`,
      ],
      confirmLabel: isCheckout ? 'Confirm Check-Out' : 'Confirm Check-In',
      tone: 'primary',
      onConfirm: async () => {
        try {
          let calId = record.calendarEventId;
          if (syncCalendar) {
            const { startISO, endISO } = buildShiftDateRange(record.date, record.shift);
            const ev = await createCalendarEvent(token, {
              summary: `${isCheckout ? 'Check-Out' : 'Check-In'}: ${record.employeeName} (${record.shift} Shift)`,
              description: `Employee: ${record.employeeName} (${record.employeeCode})\nRole: ${record.role}\nStatus: ${record.status}\nCheck-In: ${record.checkIn || '—'}\nCheck-Out: ${record.checkOut || '—'}\nHours: ${record.hours.toFixed(2)}`,
              startISO,
              endISO,
            });
            calId = ev.id;
          }

          const finalRecord: AttendanceRecord = { ...record, calendarEventId: calId };
          if (isCheckout) {
            await updateAttendanceRow(token, workspace, finalRecord);
          } else {
            await appendAttendanceRow(token, workspace, finalRecord);
          }

          const [freshRecords, freshEvents] = await Promise.all([
            fetchAttendanceRecords(token, workspace),
            listCalendarEvents(
              token,
              new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
              new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
            ).catch(() => calendarEvents),
          ]);
          setRecords(freshRecords);
          setCalendarEvents(freshEvents);
          showToast(
            'success',
            `${record.employeeName} ${isCheckout ? 'checked out' : 'checked in'} successfully.`
          );
        } catch (err) {
          handleApiError(err, 'Failed to save check-in entry.');
        }
      },
    });
  };

  const handleSaveLedgerRecord = (record: AttendanceRecord, isEdit: boolean) => {
    if (!token || !workspace) return;
    setConfirmDialog({
      open: true,
      title: isEdit
        ? `Update attendance for ${record.employeeName}?`
        : `Add attendance entry for ${record.employeeName}?`,
      description: isEdit
        ? `This will overwrite row ${record.rowIndex} in the "${workspace.attendanceSheetName}" tab of your Google Sheet.`
        : `This will append a new row to "${workspace.attendanceSheetName}" in Google Sheets.`,
      details: [
        `Date: ${record.date} · Shift: ${record.shift} · Status: ${record.status}`,
        `In: ${record.checkIn || '—'} · Out: ${record.checkOut || '—'} · Hours: ${record.hours.toFixed(2)}`,
      ],
      confirmLabel: isEdit ? 'Update Row' : 'Add to Sheet',
      tone: 'primary',
      onConfirm: async () => {
        try {
          if (isEdit) {
            await updateAttendanceRow(token, workspace, record);
          } else {
            await appendAttendanceRow(token, workspace, record);
          }
          const fresh = await fetchAttendanceRecords(token, workspace);
          setRecords(fresh);
          showToast('success', 'Attendance record saved to Google Sheets.');
        } catch (err) {
          handleApiError(err, 'Failed to save attendance entry.');
        }
      },
    });
  };

  const handleDeleteLedgerRecord = (record: AttendanceRecord) => {
    if (!token || !workspace || !record.rowIndex) return;
    setConfirmDialog({
      open: true,
      title: `Delete attendance row for ${record.employeeName}?`,
      description: `This permanently deletes row ${record.rowIndex} from the "${workspace.attendanceSheetName}" tab in Google Sheets.`,
      details: [
        `${record.date} · ${record.employeeName} (${record.shift}) · ${record.status}`,
      ],
      confirmLabel: 'Delete Row',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await deleteAttendanceRow(token, workspace, record.rowIndex!);
          const fresh = await fetchAttendanceRecords(token, workspace);
          setRecords(fresh);
          showToast('success', 'Attendance row deleted.');
        } catch (err) {
          handleApiError(err, 'Failed to delete attendance row.');
        }
      },
    });
  };

  const handleDownloadPdf = (
    targetRecords: AttendanceRecord[] = records,
    dateLabel = 'All Recorded Dates'
  ) => {
    const filename = downloadAttendancePdf({
      records: targetRecords,
      employees,
      dateLabel,
      generatedBy: user?.displayName || user?.email || undefined,
    });
    showToast('success', `Downloaded ${filename}.`);
  };

  const handleSavePdfToDrive = (
    targetRecords: AttendanceRecord[] = records,
    dateLabel = getTodayISO()
  ) => {
    if (!token || !workspace) return;
    const { blob, filename } = buildAttendancePdf({
      records: targetRecords,
      employees,
      dateLabel,
      generatedBy: user?.displayName || user?.email || undefined,
    });

    setConfirmDialog({
      open: true,
      title: 'Save PDF report to Google Drive?',
      description:
        'Uploads the formatted attendance PDF directly into your "Haider Jamal Filling Station - Attendance / PDF Reports" Drive folder.',
      details: [
        `File: ${filename}`,
        `Included records: ${targetRecords.length} row(s)`,
      ],
      confirmLabel: 'Upload PDF to Drive',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await uploadFileToDrive(token, workspace.reportsFolderId, filename, blob, 'application/pdf');
          const files = await listDriveFolderFiles(token, workspace.reportsFolderId);
          setDriveReports(files.filter((f) => f.mimeType === 'application/pdf' || f.name.endsWith('.pdf')));
          showToast('success', `Saved ${filename} to Google Drive.`);
        } catch (err) {
          handleApiError(err, 'Failed to upload PDF report to Drive.');
        }
      },
    });
  };

  const handleSyncDailySummaryToCalendar = () => {
    if (!token) return;
    const today = getTodayISO();
    const todayRows = records.filter((r) => r.date === today);
    const present = todayRows.filter((r) => r.status === 'Present').length;
    const late = todayRows.filter((r) => r.status === 'Late').length;
    const absent = todayRows.filter((r) => r.status === 'Absent').length;
    const totalHours = todayRows.reduce((s, r) => s + (Number(r.hours) || 0), 0);
    const startDate = new Date();
    startDate.setHours(21, 30, 0, 0);
    const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);

    setConfirmDialog({
      open: true,
      title: "Post today's attendance summary to Calendar?",
      description:
        'Creates a daily station summary event on your primary Google Calendar with today’s live attendance counts.',
      details: [
        `Date: ${today}`,
        `Present: ${present} · Late: ${late} · Absent: ${absent} · Hours: ${totalHours.toFixed(1)}`,
      ],
      confirmLabel: 'Create Calendar Event',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await createCalendarEvent(token, {
            summary: `Attendance Summary — ${ORGANIZATION_NAME} (${today})`,
            description: `Present: ${present}\nLate: ${late}\nAbsent: ${absent}\nTotal Logged Hours: ${totalHours.toFixed(
              2
            )}\nActive Staff Count: ${employees.filter((e) => e.status === 'Active').length}${
              workspace?.spreadsheetUrl ? `\nGoogle Sheet: ${workspace.spreadsheetUrl}` : ''
            }`,
            startISO: startDate.toISOString(),
            endISO: endDate.toISOString(),
          });
          const eventsList = await listCalendarEvents(
            token,
            new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
            new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          );
          setCalendarEvents(eventsList);
          showToast('success', 'Daily summary posted to Google Calendar.');
        } catch (err) {
          handleApiError(err, 'Failed to create Google Calendar summary.');
        }
      },
    });
  };

  const handleCreateShiftEvent = (payload: {
    summary: string;
    description: string;
    startISO: string;
    endISO: string;
  }) => {
    if (!token) return;
    setConfirmDialog({
      open: true,
      title: 'Add shift event to Google Calendar?',
      description: `Creates "${payload.summary}" on your primary Google Calendar.`,
      details: [
        `Start: ${new Date(payload.startISO).toLocaleString()}`,
        `End: ${new Date(payload.endISO).toLocaleString()}`,
      ],
      confirmLabel: 'Schedule Shift',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await createCalendarEvent(token, payload);
          const eventsList = await listCalendarEvents(
            token,
            new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
            new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          );
          setCalendarEvents(eventsList);
          showToast('success', 'Shift event added to Google Calendar.');
        } catch (err) {
          handleApiError(err, 'Failed to create calendar event.');
        }
      },
    });
  };

  const handleDeleteCalendarEvent = (ev: CalendarEventItem) => {
    if (!token) return;
    setConfirmDialog({
      open: true,
      title: `Delete calendar event "${ev.summary}"?`,
      description: 'This will permanently remove the event from your primary Google Calendar.',
      confirmLabel: 'Delete Event',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await deleteCalendarEvent(token, ev.id);
          setCalendarEvents((prev) => prev.filter((item) => item.id !== ev.id));
          showToast('success', 'Calendar event deleted.');
        } catch (err) {
          handleApiError(err, 'Failed to delete calendar event.');
        }
      },
    });
  };

  const handleDeleteDriveReport = (file: DriveFileSummary) => {
    if (!token) return;
    setConfirmDialog({
      open: true,
      title: `Delete "${file.name}" from Drive?`,
      description: 'This permanently deletes the archived PDF report file from Google Drive.',
      confirmLabel: 'Delete File',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await deleteDriveFile(token, file.id);
          setDriveReports((prev) => prev.filter((f) => f.id !== file.id));
          showToast('success', 'Deleted report from Google Drive.');
        } catch (err) {
          handleApiError(err, 'Failed to delete Drive report.');
        }
      },
    });
  };

  const handleConnectExistingSheet = (spreadsheetId: string) => {
    if (!token || !workspace) return;
    setConfirmDialog({
      open: true,
      title: 'Connect a different Google Sheet?',
      description:
        'The app will inspect the selected spreadsheet and ensure "Attendance" and "Employees" tabs exist before reading live data.',
      details: [`Spreadsheet ID: ${spreadsheetId}`],
      confirmLabel: 'Connect Sheet',
      tone: 'primary',
      onConfirm: async () => {
        try {
          const setup = await attachExistingSpreadsheet(
            token,
            workspace.folderId,
            workspace.photosFolderId,
            workspace.reportsFolderId,
            spreadsheetId
          );
          setWorkspace(setup);
          try {
            window.localStorage.setItem('hjfs_sheet_id', setup.spreadsheetId);
          } catch {
            // ignore
          }
          const [empList, attList] = await Promise.all([
            fetchEmployees(token, setup),
            fetchAttendanceRecords(token, setup),
          ]);
          setEmployees(empList);
          setRecords(attList);
          showToast('success', `Connected to "${setup.spreadsheetName}".`);
        } catch (err) {
          handleApiError(err, 'Could not connect to that spreadsheet.');
        }
      },
    });
  };

  const handleCreateNewSheet = () => {
    if (!token || !workspace) return;
    setConfirmDialog({
      open: true,
      title: 'Create a new Attendance Ledger spreadsheet?',
      description:
        'Creates a fresh Google Sheet inside your Drive attendance folder with pre-formatted "Attendance" and "Employees" tabs.',
      confirmLabel: 'Create Sheet',
      tone: 'primary',
      onConfirm: async () => {
        try {
          const title = `${ORGANIZATION_NAME} - Attendance Ledger (${getTodayISO()})`;
          const setup = await createAttendanceSpreadsheet(token, workspace.folderId, title);
          setWorkspace(setup);
          setEmployees([]);
          setRecords([]);
          try {
            window.localStorage.setItem('hjfs_sheet_id', setup.spreadsheetId);
          } catch {
            // ignore
          }
          const sheetsList = await listAppSpreadsheets(token);
          setAvailableSheets(sheetsList);
          showToast('success', `Created "${setup.spreadsheetName}".`);
        } catch (err) {
          handleApiError(err, 'Failed to create new Google Sheet.');
        }
      },
    });
  };

  // ===========================================================================
  // RENDER GATES
  // ===========================================================================

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9]">
        <div className="flex items-center gap-2.5 text-sm text-[#4B5563]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#0D7A5F]" />
          Loading workspace...
        </div>
      </div>
    );
  }

  if (needsAuth || !token) {
    return (
      <>
        <SignedOutLanding
          onSignIn={handleLogin}
          isSigningIn={isLoggingIn}
          notice={authNotice}
        />
        <OfflineBanner />
      </>
    );
  }

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeView)?.label || 'Overview';

  return (
    <div className="flex min-h-screen bg-[#F6F7F9] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col justify-between border-r border-[#DCE1E8] bg-white lg:flex">
        <div>
          <div className="flex items-center gap-3 border-b border-[#DCE1E8] px-6 py-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F1E2E] text-white">
              <Fuel className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block truncate font-display text-base font-bold tracking-tight text-[#0F1E2E]">
                Haider Jamal
              </span>
              <span className="block truncate text-xs font-medium text-[#64748B]">
                Filling Station
              </span>
            </div>
          </div>

          <nav className="space-y-1.5 p-4" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#E6F4F0] text-[#0D7A5F]'
                      : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F1E2E]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {workspace?.spreadsheetUrl && (
            <div className="mx-4 mt-4 border-t border-[#E2E8F0] pt-4">
              <a
                href={workspace.spreadsheetUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F1E2E]"
              >
                <span className="truncate">Open Live Sheet</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>
            </div>
          )}
        </div>

        <div className="border-t border-[#E5E7EB] p-4">
          <PWAInstallButton variant="sidebar" className="mb-3" />
          <div className="flex items-center gap-2.5">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Account'}
                referrerPolicy="no-referrer"
                className="h-8 w-8 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F1E2E] text-xs font-semibold text-white">
                {(user?.displayName || user?.email || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-[#111827]">
                {user?.displayName || 'Station Account'}
              </div>
              <div className="truncate text-[11px] text-[#6B7280]">{user?.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F1E2E]/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 flex w-64 flex-col justify-between bg-white shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-4">
                <span className="font-display text-sm font-semibold text-[#0F1E2E]">
                  Haider Jamal Station
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1 text-[#6B7280]"
                  aria-label="Close navigation"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1 p-3">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveView(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                        isActive
                          ? 'bg-[#E6F4F0] text-[#0D7A5F]'
                          : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="border-t border-[#E5E7EB] p-4">
              <PWAInstallButton variant="sidebar" className="mb-2.5" />
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs font-medium text-[#374151]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#DCE1E8] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-[#334155] hover:bg-[#F1F5F9] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-base text-[#64748B]">
              <span className="hidden font-medium sm:inline">{ORGANIZATION_NAME} / </span>
              <span className="font-bold text-[#0F1E2E]">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3 lg:gap-4">
            <span className="hidden font-mono text-sm font-semibold text-[#0F1E2E] tabular-nums md:inline whitespace-nowrap">
              {currentNow.toLocaleDateString('en-US', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}{' '}
              ·{' '}
              {currentNow.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={isRefreshing || isLoadingData}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-semibold text-[#0F1E2E] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 sm:gap-2 sm:px-4"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing || isLoadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync Workspace</span>
              <span className="sm:hidden">Sync</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6 lg:p-8">
          {bannerError && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{bannerError}</span>
              </div>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-[#991B1B] hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeView === 'overview' && (
            <OverviewView
              employees={employees}
              records={records}
              spreadsheetUrl={workspace?.spreadsheetUrl}
              onNavigate={setActiveView}
              onDownloadPdf={() => handleDownloadPdf(records, 'All Recorded Dates')}
              onSavePdfToDrive={() => handleSavePdfToDrive(records, getTodayISO())}
              onSyncDailySummaryToCalendar={handleSyncDailySummaryToCalendar}
              isLoadingData={isLoadingData}
            />
          )}

          {activeView === 'checkin' && (
            <CheckInView
              employees={employees}
              records={records}
              onQuickCheckInOut={handleQuickCheckInOut}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'ledger' && (
            <AttendanceLedgerView
              employees={employees}
              records={records}
              onRefresh={handleRefreshAll}
              isRefreshing={isRefreshing}
              onSaveRecord={handleSaveLedgerRecord}
              onDeleteRecord={handleDeleteLedgerRecord}
              onDownloadPdf={handleDownloadPdf}
              onSavePdfToDrive={handleSavePdfToDrive}
            />
          )}

          {activeView === 'employees' && (
            <EmployeesView
              employees={employees}
              onSaveEmployee={handleSaveEmployee}
              onDeleteEmployee={handleDeleteEmployee}
            />
          )}

          {activeView === 'integrations' && (
            <IntegrationsView
              workspace={workspace}
              employees={employees}
              driveReports={driveReports}
              availableSheets={availableSheets}
              calendarEvents={calendarEvents}
              isRefreshing={isRefreshing}
              onRefreshAll={handleRefreshAll}
              onConnectExistingSheet={handleConnectExistingSheet}
              onCreateNewSheet={handleCreateNewSheet}
              onSavePdfToDrive={() => handleSavePdfToDrive(records, getTodayISO())}
              onCreateShiftEvent={handleCreateShiftEvent}
              onDeleteCalendarEvent={handleDeleteCalendarEvent}
              onDeleteDriveReport={handleDeleteDriveReport}
            />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === 'success'
              ? 'border-[#A7F3D0] bg-white text-[#065F46]'
              : 'border-[#FECACA] bg-white text-[#991B1B]'
          }`}
          role="status"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D7A5F]" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Global Explicit Confirmation Modal */}
      <ConfirmModal dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
      <OfflineBanner />
    </div>
  );
}
