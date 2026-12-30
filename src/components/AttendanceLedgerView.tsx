import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Download,
  CloudUpload,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  Employee,
  SHIFT_DEFINITIONS,
  ShiftName,
} from '../types';
import {
  calculateWorkedHours,
  deriveCheckInStatus,
  exportAttendanceCsv,
  formatTimeDisplay,
  generateRecordId,
  getCurrentTimeHHMM,
  getStatusColorClass,
  getTodayISO,
  inferCurrentShift,
} from '../utils/dateAndImage';

interface AttendanceLedgerViewProps {
  employees: Employee[];
  records: AttendanceRecord[];
  onRefresh: () => void;
  isRefreshing: boolean;
  onSaveRecord: (record: AttendanceRecord, isEdit: boolean) => void;
  onDeleteRecord: (record: AttendanceRecord) => void;
  onDownloadPdf: (filteredRecords: AttendanceRecord[], dateLabel: string) => void;
  onSavePdfToDrive: (filteredRecords: AttendanceRecord[], dateLabel: string) => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Late', 'Absent', 'Half Day', 'On Leave'];

export function AttendanceLedgerView({
  employees,
  records,
  onRefresh,
  isRefreshing,
  onSaveRecord,
  onDeleteRecord,
  onDownloadPdf,
  onSavePdfToDrive,
}: AttendanceLedgerViewProps) {
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [shiftFilter, setShiftFilter] = useState<'All' | ShiftName>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AttendanceStatus>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [formDate, setFormDate] = useState(() => getTodayISO());
  const [formEmployeeCode, setFormEmployeeCode] = useState('');
  const [formShift, setFormShift] = useState<ShiftName>(() => inferCurrentShift());
  const [formCheckIn, setFormCheckIn] = useState(() => getCurrentTimeHHMM());
  const [formCheckOut, setFormCheckOut] = useState('');
  const [formStatus, setFormStatus] = useState<AttendanceStatus>('Present');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...records]
      .filter((r) => {
        if (dateFrom && r.date < dateFrom) return false;
        if (dateTo && r.date > dateTo) return false;
        if (shiftFilter !== 'All' && r.shift !== shiftFilter) return false;
        if (statusFilter !== 'All' && r.status !== statusFilter) return false;
        if (q) {
          const hay = `${r.employeeName} ${r.employeeCode} ${r.role} ${r.notes} ${r.recordId}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.checkIn || '').localeCompare(a.checkIn || '');
      });
  }, [records, search, dateFrom, dateTo, shiftFilter, statusFilter]);

  const dateLabel = useMemo(() => {
    if (dateFrom && dateTo) return `${dateFrom} to ${dateTo}`;
    if (dateFrom) return `From ${dateFrom}`;
    if (dateTo) return `Until ${dateTo}`;
    return 'All Recorded Dates';
  }, [dateFrom, dateTo]);

  const totals = useMemo(() => {
    const present = filteredRecords.filter((r) => r.status === 'Present').length;
    const late = filteredRecords.filter((r) => r.status === 'Late').length;
    const absent = filteredRecords.filter((r) => r.status === 'Absent').length;
    const hours = filteredRecords.reduce((sum, r) => sum + (Number(r.hours) || 0), 0);
    return { present, late, absent, hours };
  }, [filteredRecords]);

  const applyPreset = (preset: 'today' | 'week' | 'month' | 'all') => {
    const today = getTodayISO();
    if (preset === 'today') {
      setDateFrom(today);
      setDateTo(today);
    } else if (preset === 'week') {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      setDateFrom(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`
      );
      setDateTo(today);
    } else if (preset === 'month') {
      const d = new Date();
      setDateFrom(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
      setDateTo(today);
    } else {
      setDateFrom('');
      setDateTo('');
    }
  };

  const openAddModal = () => {
    const today = getTodayISO();
    const nowTime = getCurrentTimeHHMM();
    const activeShift = inferCurrentShift();
    setEditingRecord(null);
    setFormDate(today);
    setFormEmployeeCode(employees[0]?.employeeCode || '');
    setFormShift(activeShift);
    setFormCheckIn(nowTime);
    setFormCheckOut('');
    setFormStatus(deriveCheckInStatus(activeShift, nowTime));
    setFormNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (rec: AttendanceRecord) => {
    setEditingRecord(rec);
    setFormDate(rec.date);
    setFormEmployeeCode(rec.employeeCode);
    setFormShift(rec.shift);
    setFormCheckIn(rec.checkIn);
    setFormCheckOut(rec.checkOut);
    setFormStatus(rec.status);
    setFormNotes(rec.notes);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((item) => item.employeeCode === formEmployeeCode);
    if (!emp && !editingRecord) {
      setFormError('Please select an employee.');
      return;
    }
    if (!formDate) {
      setFormError('Please choose a valid date.');
      return;
    }

    const hours =
      formStatus === 'Absent' || formStatus === 'On Leave'
        ? 0
        : calculateWorkedHours(formCheckIn, formCheckOut);

    const record: AttendanceRecord = editingRecord
      ? {
          ...editingRecord,
          date: formDate,
          employeeCode: emp?.employeeCode || editingRecord.employeeCode,
          employeeName: emp?.name || editingRecord.employeeName,
          role: emp?.role || editingRecord.role,
          shift: formShift,
          checkIn: formStatus === 'Absent' || formStatus === 'On Leave' ? '' : formCheckIn,
          checkOut: formStatus === 'Absent' || formStatus === 'On Leave' ? '' : formCheckOut,
          hours,
          status: formStatus,
          notes: formNotes.trim(),
        }
      : {
          recordId: generateRecordId(),
          date: formDate,
          employeeCode: emp!.employeeCode,
          employeeName: emp!.name,
          role: emp!.role,
          shift: formShift,
          checkIn: formStatus === 'Absent' || formStatus === 'On Leave' ? '' : formCheckIn,
          checkOut: formStatus === 'Absent' || formStatus === 'On Leave' ? '' : formCheckOut,
          hours,
          status: formStatus,
          method: 'Manual Entry',
          confidence: null,
          notes: formNotes.trim(),
          calendarEventId: '',
        };

    setModalOpen(false);
    onSaveRecord(record, Boolean(editingRecord));
  };

  return (
    <div className="animate-panel space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCE1E8] pb-5 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-[#64748B]">
            Google Sheets Live Mirror · {dateLabel}
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0F1E2E]">
            Attendance Ledger
          </h2>
          <p className="mt-1 text-base text-[#475569]">
            Filter, edit, export CSV/PDF, or archive signed attendance reports directly to Google Drive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() =>
              exportAttendanceCsv(
                filteredRecords,
                `Haider_Jamal_Attendance_${dateLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')}.csv`
              )
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => onDownloadPdf(filteredRecords, dateLabel)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
          >
            <Download className="h-4 w-4" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => onSavePdfToDrive(filteredRecords, dateLabel)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
          >
            <CloudUpload className="h-4 w-4 text-[#0D7A5F]" />
            Save to Drive
          </button>
          <button
            type="button"
            onClick={openAddModal}
            disabled={employees.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A624C] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, role, or notes..."
              className="w-full rounded-lg border border-[#D1D5DB] py-2 pl-9 pr-3 text-sm text-[#111827] focus:border-[#0D7A5F] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#0D7A5F] focus:outline-none"
            />
            <span className="text-xs text-[#6B7280]">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#0D7A5F] focus:outline-none"
            />
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value as 'All' | ShiftName)}
              aria-label="Filter by shift"
              className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#0D7A5F] focus:outline-none"
            >
              <option value="All">All Shifts</option>
              <option value="Day">Day (8 AM–7 PM)</option>
              <option value="Night">Night (7 PM–8 AM)</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | AttendanceStatus)}
              aria-label="Filter by status"
              className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#0D7A5F] focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F4F6] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['today', 'week', 'month', 'all'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPreset(preset)}
                className="whitespace-nowrap rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6]"
              >
                {preset === 'today'
                  ? 'Today'
                  : preset === 'week'
                  ? 'Last 7 Days'
                  : preset === 'month'
                  ? 'This Month'
                  : 'All Dates'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B5563] tabular-nums">
            <span>{filteredRecords.length} rows</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#0D7A5F]">{totals.present} Present</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#B45309]">{totals.late} Late</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#B91C1C]">{totals.absent} Absent</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-medium text-[#0F1E2E]">
              {totals.hours.toFixed(2)} hrs
            </span>
          </div>
        </div>
      </div>

      {/* Ledger table */}
      <div className="rounded-2xl border border-[#DCE1E8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-[#DCE1E8] bg-[#F8FAFC] text-sm font-semibold text-[#475569]">
              <tr>
                <th className="px-5 py-4">Date</th>
                <th className="px-4 py-4">Employee</th>
                <th className="px-4 py-4">Shift</th>
                <th className="px-4 py-4">Check-In</th>
                <th className="px-4 py-4">Check-Out</th>
                <th className="px-4 py-4 text-right">Hours</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">Method</th>
                <th className="px-4 py-4">Notes</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-base text-[#64748B]">
                    No attendance records match the current filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.recordId} className="hover:bg-[#F8FAFC]">
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-sm font-medium text-[#334155] tabular-nums">
                      {r.date}
                    </td>
                    <td className="px-4 py-4">
                      <div className="text-base font-bold text-[#0F1E2E] whitespace-nowrap">
                        {r.employeeName}
                      </div>
                      <div className="text-sm text-[#64748B] whitespace-nowrap tabular-nums">
                        <span className="font-mono">{r.employeeCode}</span> · {r.role}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-[#334155]">
                      {r.shift}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-mono text-sm font-semibold text-[#0F1E2E] tabular-nums">
                      {formatTimeDisplay(r.checkIn)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-mono text-sm font-semibold text-[#0F1E2E] tabular-nums">
                      {formatTimeDisplay(r.checkOut)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-mono text-sm font-semibold text-[#0F1E2E] tabular-nums">
                      {r.hours > 0 ? r.hours.toFixed(2) : '—'}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-4 text-sm font-bold ${getStatusColorClass(
                        r.status
                      )}`}
                    >
                      {r.status}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-[#475569]">
                      {r.method || 'Manual Entry'}
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-xs text-[#6B7280]">
                      {r.notes || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          className="rounded-md p-1.5 text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
                          aria-label={`Edit attendance for ${r.employeeName}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(r)}
                          className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                          aria-label={`Delete attendance for ${r.employeeName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Attendance Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E2E]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-panel w-full max-w-lg rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <h3 className="font-display text-lg font-semibold text-[#0F1E2E]">
                {editingRecord ? 'Edit Attendance Record' : 'Log Manual Attendance'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Employee</label>
                  <select
                    value={formEmployeeCode}
                    onChange={(e) => {
                      setFormEmployeeCode(e.target.value);
                      const found = employees.find((x) => x.employeeCode === e.target.value);
                      if (found && !editingRecord) setFormShift(found.shift);
                    }}
                    disabled={Boolean(editingRecord)}
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] disabled:bg-[#F3F4F6]"
                  >
                    {employees.map((emp) => (
                      <option key={emp.employeeCode} value={emp.employeeCode}>
                        {emp.name} ({emp.employeeCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-[#374151]">Date</label>
                    <button
                      type="button"
                      onClick={() => setFormDate(getTodayISO())}
                      className="text-[11px] font-medium text-[#0D7A5F] hover:underline"
                    >
                      Today
                    </button>
                  </div>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#111827]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Shift</label>
                  <select
                    value={formShift}
                    onChange={(e) => setFormShift(e.target.value as ShiftName)}
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827]"
                  >
                    {(Object.keys(SHIFT_DEFINITIONS) as ShiftName[]).map((s) => (
                      <option key={s} value={s}>
                        {s} ({SHIFT_DEFINITIONS[s].label})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as AttendanceStatus)}
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827]"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formStatus !== 'Absent' && formStatus !== 'On Leave' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-[#374151]">Check-In</label>
                      <button
                        type="button"
                        onClick={() => setFormCheckIn(getCurrentTimeHHMM())}
                        className="text-[11px] font-medium text-[#0D7A5F] hover:underline"
                      >
                        Now
                      </button>
                    </div>
                    <input
                      type="time"
                      value={formCheckIn}
                      onChange={(e) => setFormCheckIn(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-mono text-[#111827]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-[#374151]">Check-Out</label>
                      <button
                        type="button"
                        onClick={() => setFormCheckOut(getCurrentTimeHHMM())}
                        className="text-[11px] font-medium text-[#0D7A5F] hover:underline"
                      >
                        Now
                      </button>
                    </div>
                    <input
                      type="time"
                      value={formCheckOut}
                      onChange={(e) => setFormCheckOut(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-mono text-[#111827]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#374151]">Notes</label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Optional remark or handover note"
                  className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#111827]"
                />
              </div>

              {formError && <p className="text-xs text-[#B91C1C]">{formError}</p>}

              <div className="flex items-center justify-end gap-2.5 border-t border-[#E5E7EB] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A624C]"
                >
                  {editingRecord ? 'Review Update' : 'Review & Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
