import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  LogIn,
  Download,
  CloudUpload,
  CalendarPlus,
  Users,
  ArrowUpRight,
} from 'lucide-react';
import { ActiveView, AttendanceRecord, Employee, ShiftName } from '../types';
import {
  formatDateReadable,
  formatTimeDisplay,
  getStatusColorClass,
  getTodayISO,
} from '../utils/dateAndImage';

interface OverviewViewProps {
  employees: Employee[];
  records: AttendanceRecord[];
  spreadsheetUrl?: string;
  onNavigate: (view: ActiveView) => void;
  onDownloadPdf: () => void;
  onSavePdfToDrive: () => void;
  onSyncDailySummaryToCalendar: () => void;
  isLoadingData: boolean;
}

export function OverviewView({
  employees,
  records,
  spreadsheetUrl,
  onNavigate,
  onDownloadPdf,
  onSavePdfToDrive,
  onSyncDailySummaryToCalendar,
  isLoadingData,
}: OverviewViewProps) {
  const [now, setNow] = useState(() => new Date());
  const todayISO = getTodayISO();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Active'),
    [employees]
  );

  const todayRecords = useMemo(
    () => records.filter((r) => r.date === todayISO),
    [records, todayISO]
  );

  const metrics = useMemo(() => {
    const present = todayRecords.filter((r) => r.status === 'Present').length;
    const late = todayRecords.filter((r) => r.status === 'Late').length;
    const checkedInCodes = new Set(todayRecords.map((r) => r.employeeCode.toLowerCase()));
    const absentExplicit = todayRecords.filter((r) => r.status === 'Absent').length;
    const unmarked = Math.max(
      0,
      activeEmployees.filter((e) => !checkedInCodes.has(e.employeeCode.toLowerCase())).length
    );
    const totalHoursToday = todayRecords.reduce((sum, r) => sum + (Number(r.hours) || 0), 0);
    const rate =
      activeEmployees.length > 0
        ? Math.min(100, Math.round(((present + late) / activeEmployees.length) * 100))
        : 0;

    return {
      present,
      late,
      absentTotal: absentExplicit + unmarked,
      unmarked,
      totalHoursToday,
      rate,
    };
  }, [activeEmployees, todayRecords]);

  // Last 7 days stacked bar trend from REAL Sheet data
  const sevenDayData = useMemo(() => {
    const days: Array<{ date: string; label: string; Present: number; Late: number; Absent: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const dayRecords = records.filter((r) => r.date === iso);
      days.push({
        date: iso,
        label: d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }),
        Present: dayRecords.filter((r) => r.status === 'Present').length,
        Late: dayRecords.filter((r) => r.status === 'Late').length,
        Absent: dayRecords.filter((r) => r.status === 'Absent').length,
      });
    }
    return days;
  }, [records]);

  // Shift coverage breakdown for today
  const shiftBreakdown = useMemo(() => {
    const shifts: ShiftName[] = ['Day', 'Night'];
    return shifts.map((shift) => {
      const assigned = activeEmployees.filter((e) => e.shift === shift).length;
      const logged = todayRecords.filter(
        (r) => r.shift === shift && (r.status === 'Present' || r.status === 'Late' || r.status === 'Half Day')
      ).length;
      const pct = assigned > 0 ? Math.min(100, Math.round((logged / assigned) * 100)) : 0;
      return { shift, assigned, logged, pct };
    });
  }, [activeEmployees, todayRecords]);

  const timeString = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (isLoadingData) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl border border-[#E5E7EB] bg-white p-5" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
      </div>
    );
  }

  return (
    <div className="animate-panel space-y-6">
      {/* Live Station Header Row */}
      <div className="rounded-2xl bg-[#0F1E2E] p-6 text-white shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="text-sm font-medium text-[#6EE7B7]">
              {formatDateReadable(todayISO)} · Haider Jamal Filling Station
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Station Attendance Overview
            </h1>
            <p className="mt-1.5 text-base text-[#CBD5E1]">
              Live reporting synced with Google Sheets, Drive, and Calendar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-2 font-mono text-2xl font-bold text-white tabular-nums sm:text-3xl">
              {timeString}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('checkin')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#0D7A5F] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#0B9271]"
            >
              <LogIn className="h-5 w-5" />
              Check-In / Out
            </button>
            <button
              type="button"
              onClick={onDownloadPdf}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-white/20"
            >
              <Download className="h-5 w-5" />
              Export PDF
            </button>
          </div>
        </div>
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#DCE1E8] bg-white p-6">
          <p className="text-sm font-semibold text-[#475569]">Present Today</p>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="font-mono text-4xl font-bold text-[#0F1E2E] tabular-nums sm:text-5xl">
              {metrics.present}
            </span>
            <span className="text-sm font-medium text-[#64748B] tabular-nums">
              / {activeEmployees.length} active
            </span>
          </div>
          <p className="mt-2.5 text-sm font-semibold text-[#0D7A5F] tabular-nums">
            {metrics.rate}% attendance rate today
          </p>
        </div>

        <div className="rounded-2xl border border-[#DCE1E8] bg-white p-6">
          <p className="text-sm font-semibold text-[#475569]">Late Arrivals</p>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="font-mono text-4xl font-bold text-[#B45309] tabular-nums sm:text-5xl">
              {metrics.late}
            </span>
            <span className="text-sm font-medium text-[#64748B]">past 15m grace</span>
          </div>
          <p className="mt-2.5 text-sm text-[#64748B]">
            Day (8 AM–7 PM) & Night (7 PM–8 AM)
          </p>
        </div>

        <div className="rounded-2xl border border-[#DCE1E8] bg-white p-6">
          <p className="text-sm font-semibold text-[#475569]">Absent / Unmarked</p>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="font-mono text-4xl font-bold text-[#B91C1C] tabular-nums sm:text-5xl">
              {metrics.absentTotal}
            </span>
            <span className="text-sm font-medium text-[#64748B] tabular-nums">
              {metrics.unmarked} awaiting
            </span>
          </div>
          <p className="mt-2.5 text-sm text-[#64748B]">
            Updated live from Google Sheet
          </p>
        </div>

        <div className="rounded-2xl border border-[#DCE1E8] bg-white p-6">
          <p className="text-sm font-semibold text-[#475569]">Logged Hours Today</p>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="font-mono text-4xl font-bold text-[#0F1E2E] tabular-nums sm:text-5xl">
              {metrics.totalHoursToday.toFixed(1)}
            </span>
            <span className="text-sm font-medium text-[#64748B]">hours</span>
          </div>
          <p className="mt-2.5 text-sm text-[#64748B] tabular-nums">
            {todayRecords.length} shift entries logged
          </p>
        </div>
      </div>

      {/* Onboarding empty state when no employees exist yet */}
      {employees.length === 0 ? (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center">
          <Users className="mx-auto h-9 w-9 text-[#0D7A5F]" />
          <h3 className="mt-4 font-display text-lg font-semibold text-[#0F1E2E]">
            Your Google Sheet is connected and ready
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4B5563]">
            Add your filling station staff to start logging daily attendance, viewing real-time shift reports, and exporting PDF attendance sheets.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="whitespace-nowrap rounded-lg bg-[#0D7A5F] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0A624C]"
            >
              Enroll First Employee
            </button>
            {spreadsheetUrl && (
              <a
                href={spreadsheetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
              >
                Open Google Sheet
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 7-Day Attendance Trend */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0F1E2E]">
                  7-Day Attendance Trend
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Daily counts computed from your Google Sheets Attendance tab
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#4B5563]">
                <span>Present (Teal)</span>
                <span aria-hidden="true">·</span>
                <span>Late (Amber)</span>
                <span aria-hidden="true">·</span>
                <span>Absent (Crimson)</span>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sevenDayData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#6B7280', fontSize: 12 }}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#6B7280', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F3F4F6' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5E7EB',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Present" stackId="a" fill="#0D7A5F" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Late" stackId="a" fill="#D97706" />
                  <Bar dataKey="Absent" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Shift coverage & Workspace actions */}
          <div className="flex flex-col justify-between gap-6 rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F1E2E]">
                Today's Shift Coverage
              </h3>
              <p className="text-xs text-[#6B7280]">
                Assigned active staff vs. checked-in logs
              </p>

              <div className="mt-5 space-y-4">
                {shiftBreakdown.map((item) => (
                  <div key={item.shift}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#111827]">
                        {item.shift} Shift{' '}
                        <span className="font-normal text-[#6B7280]">
                          ({item.shift === 'Day' ? '8 AM–7 PM' : '7 PM–8 AM'})
                        </span>
                      </span>
                      <span className="font-mono text-[#4B5563] tabular-nums">
                        {item.logged} / {item.assigned} ({item.pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                      <div
                        className="h-full rounded-full bg-[#0D7A5F] transition-all duration-300"
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-[#E5E7EB] pt-4">
              <button
                type="button"
                onClick={onSavePdfToDrive}
                className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6]"
              >
                <span className="flex items-center gap-2">
                  <CloudUpload className="h-4 w-4 text-[#0D7A5F]" />
                  Save PDF Report to Drive
                </span>
                <ArrowUpRight className="h-4 w-4 text-[#6B7280]" />
              </button>
              <button
                type="button"
                onClick={onSyncDailySummaryToCalendar}
                className="flex w-full items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6]"
              >
                <span className="flex items-center gap-2">
                  <CalendarPlus className="h-4 w-4 text-[#0D7A5F]" />
                  Post Summary to Calendar
                </span>
                <ArrowUpRight className="h-4 w-4 text-[#6B7280]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recent today's activity */}
      {employees.length > 0 && (
        <div className="rounded-xl border border-[#E5E7EB] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F1E2E]">
                Today's Attendance Activity
              </h3>
              <p className="text-xs text-[#6B7280]">
                {todayRecords.length} record{todayRecords.length === 1 ? '' : 's'} logged on {todayISO}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="whitespace-nowrap text-xs font-medium text-[#0D7A5F] hover:underline"
            >
              View Full Sheet
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Shift</th>
                  <th className="px-4 py-3">Check-In</th>
                  <th className="px-4 py-3">Check-Out</th>
                  <th className="px-4 py-3 text-right">Hours</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {todayRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-sm text-[#6B7280]">
                      No check-ins recorded yet for today. Log attendance from the Attendance Sheet view.
                    </td>
                  </tr>
                ) : (
                  todayRecords.slice(0, 10).map((r) => (
                    <tr key={r.recordId} className="hover:bg-[#F9FAFB]">
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#111827]">{r.employeeName}</div>
                        <div className="font-mono text-xs text-[#6B7280] tabular-nums">
                          {r.employeeCode}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#4B5563]">{r.role}</td>
                      <td className="px-4 py-3 text-[#4B5563]">{r.shift}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#111827] tabular-nums">
                        {formatTimeDisplay(r.checkIn)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#111827] tabular-nums">
                        {formatTimeDisplay(r.checkOut)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#111827] tabular-nums">
                        {r.hours > 0 ? r.hours.toFixed(2) : '—'}
                      </td>
                      <td className={`px-4 py-3 text-xs font-medium ${getStatusColorClass(r.status)}`}>
                        {r.status}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#4B5563]">
                        {r.method || 'Manual Entry'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
