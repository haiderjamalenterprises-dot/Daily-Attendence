import { useEffect, useMemo, useState } from 'react';
import {
  LogIn,
  LogOut,
  Clock,
  Search,
  CheckCircle2,
  UserPlus,
  Users,
  CalendarDays,
} from 'lucide-react';
import {
  ActiveView,
  AttendanceRecord,
  Employee,
  SHIFT_DEFINITIONS,
  ShiftName,
} from '../types';
import {
  ORGANIZATION_NAME,
  calculateWorkedHours,
  deriveCheckInStatus,
  formatDateReadable,
  formatTimeDisplay,
  generateRecordId,
  getCurrentTimeHHMM,
  getTodayISO,
  inferCurrentShift,
} from '../utils/dateAndImage';

interface CheckInViewProps {
  employees: Employee[];
  records: AttendanceRecord[];
  onQuickCheckInOut: (
    record: AttendanceRecord,
    action: 'checkin' | 'checkout',
    syncCalendar: boolean
  ) => void;
  onNavigate: (view: ActiveView) => void;
}

export function CheckInView({
  employees,
  records,
  onQuickCheckInOut,
  onNavigate,
}: CheckInViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState<'All' | ShiftName>('All');
  const [syncCalendar, setSyncCalendar] = useState(true);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayISO = getTodayISO();
  const activeShift = inferCurrentShift();

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Active'),
    [employees]
  );

  // Latest today's record per employee
  const todayRecordByEmployee = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    records
      .filter((r) => r.date === todayISO)
      .forEach((r) => {
        const key = r.employeeCode.toLowerCase();
        const prev = map.get(key);
        if (!prev || (r.checkIn || '') >= (prev.checkIn || '')) {
          map.set(key, r);
        }
      });
    return map;
  }, [records, todayISO]);

  const counts = useMemo(() => {
    let checkedInNow = 0;
    let completed = 0;
    let waiting = 0;
    activeEmployees.forEach((emp) => {
      const rec = todayRecordByEmployee.get(emp.employeeCode.toLowerCase());
      if (!rec) waiting += 1;
      else if (rec.checkIn && !rec.checkOut && rec.status !== 'Absent' && rec.status !== 'On Leave') {
        checkedInNow += 1;
      } else {
        completed += 1;
      }
    });
    return { checkedInNow, completed, waiting };
  }, [activeEmployees, todayRecordByEmployee]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeEmployees.filter((emp) => {
      if (shiftFilter !== 'All' && emp.shift !== shiftFilter) return false;
      if (q) {
        return `${emp.name} ${emp.employeeCode} ${emp.role} ${emp.shift}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [activeEmployees, shiftFilter, search]);

  const handleCheckIn = (emp: Employee) => {
    const currentTime = getCurrentTimeHHMM();
    const shiftToLog = emp.shift || activeShift;
    const status = deriveCheckInStatus(shiftToLog, currentTime);
    const record: AttendanceRecord = {
      recordId: generateRecordId(),
      date: todayISO,
      employeeCode: emp.employeeCode,
      employeeName: emp.name,
      role: emp.role,
      shift: shiftToLog,
      checkIn: currentTime,
      checkOut: '',
      hours: 0,
      status,
      method: 'Quick Check-In',
      confidence: null,
      notes: '',
      calendarEventId: '',
    };
    onQuickCheckInOut(record, 'checkin', syncCalendar);
  };

  const handleCheckOut = (emp: Employee, existing: AttendanceRecord) => {
    const currentTime = getCurrentTimeHHMM();
    const hours = calculateWorkedHours(existing.checkIn, currentTime);
    const updated: AttendanceRecord = {
      ...existing,
      checkOut: currentTime,
      hours,
    };
    onQuickCheckInOut(updated, 'checkout', syncCalendar);
  };

  const liveTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="animate-panel space-y-6">
      {/* Executive Live Clock & Shift Banner */}
      <div className="rounded-2xl bg-[#0F1E2E] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="text-sm font-medium text-[#6EE7B7]">
              {ORGANIZATION_NAME} · Live Staff Check-In Desk
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {activeShift} Shift Active
            </h1>
            <p className="mt-1.5 text-base text-[#CBD5E1]">
              {SHIFT_DEFINITIONS[activeShift].label} · {formatDateReadable(todayISO)}
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end">
            <div className="flex items-center gap-3 font-mono text-4xl font-bold tracking-tight text-white tabular-nums sm:text-5xl">
              <Clock className="h-8 w-8 text-[#34D399]" />
              {liveTime}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#E2E8F0] tabular-nums">
              <span>
                <strong className="text-white">{counts.waiting}</strong> Awaiting Check-In
              </span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span>
                <strong className="text-[#6EE7B7]">{counts.checkedInNow}</strong> On Duty Now
              </span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span>
                <strong className="text-white">{counts.completed}</strong> Completed Today
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Controls Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DCE1E8] bg-white p-5 lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name, code, or role..."
              className="w-full rounded-xl border border-[#CBD5E1] py-3 pl-11 pr-4 text-base text-[#0F172A] focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-[#F1F5F9] p-1">
            {(['All', 'Day', 'Night'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setShiftFilter(s)}
                className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                  shiftFilter === s
                    ? 'bg-white text-[#0F1E2E] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {s === 'All' ? 'All Shifts' : `${s} Shift`}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#334155]">
          <input
            type="checkbox"
            checked={syncCalendar}
            onChange={(e) => setSyncCalendar(e.target.checked)}
            className="h-4.5 w-4.5 rounded border-[#94A3B8] accent-[#0D7A5F]"
          />
          <CalendarDays className="h-4 w-4 text-[#0D7A5F]" />
          <span>Sync event to Google Calendar</span>
        </label>
      </div>

      {/* Staff Check-In Grid */}
      {activeEmployees.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE1E8] bg-white px-6 py-14 text-center">
          <Users className="mx-auto h-12 w-12 text-[#0D7A5F]" />
          <h2 className="mt-4 font-display text-2xl font-bold text-[#0F1E2E]">
            No active employees enrolled yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-base text-[#475569]">
            Add your filling station staff to start using one-click Check-In and Check-Out synced with Google Sheets.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('employees')}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0D7A5F] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#0A624C]"
          >
            <UserPlus className="h-5 w-5" />
            Add First Employee
          </button>
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE1E8] bg-white px-6 py-12 text-center text-base text-[#64748B]">
          No employees match your current search or shift filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEmployees.map((emp) => {
            const rec = todayRecordByEmployee.get(emp.employeeCode.toLowerCase());
            const isCheckedIn = Boolean(
              rec && rec.checkIn && !rec.checkOut && rec.status !== 'Absent' && rec.status !== 'On Leave'
            );
            const isCompleted = Boolean(rec && rec.checkIn && rec.checkOut);
            const isAbsentOrLeave = Boolean(rec && (rec.status === 'Absent' || rec.status === 'On Leave'));

            return (
              <div
                key={emp.employeeCode}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE1E8] bg-white p-6 transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-2xl font-bold tracking-tight text-[#0F1E2E]">
                        {emp.name}
                      </h3>
                      <p className="mt-1 text-base font-medium text-[#475569]">
                        {emp.role}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold text-[#64748B] tabular-nums">
                      {emp.employeeCode}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 border-t border-[#E2E8F0] pt-4 text-sm text-[#475569]">
                    <div className="flex items-center justify-between">
                      <span>Assigned Shift</span>
                      <span className="font-semibold text-[#0F1E2E]">
                        {emp.shift} ({emp.shift === 'Day' ? '8 AM–7 PM' : '7 PM–8 AM'})
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Today's Status</span>
                      {isCheckedIn && rec ? (
                        <span
                          className={`font-semibold tabular-nums ${
                            rec.status === 'Late' ? 'text-[#B45309]' : 'text-[#0D7A5F]'
                          }`}
                        >
                          {rec.status} · In {formatTimeDisplay(rec.checkIn)}
                        </span>
                      ) : isCompleted && rec ? (
                        <span className="font-semibold text-[#0D7A5F] tabular-nums">
                          Completed · {rec.hours.toFixed(2)} hrs
                        </span>
                      ) : isAbsentOrLeave && rec ? (
                        <span className="font-semibold text-[#B91C1C]">{rec.status}</span>
                      ) : (
                        <span className="font-medium text-[#64748B]">Not checked in</span>
                      )}
                    </div>

                    {isCompleted && rec && (
                      <div className="flex items-center justify-between text-sm text-[#475569]">
                        <span>Shift Times</span>
                        <span className="font-mono font-medium text-[#0F1E2E] tabular-nums">
                          {formatTimeDisplay(rec.checkIn)} → {formatTimeDisplay(rec.checkOut)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6">
                  {!rec && (
                    <button
                      type="button"
                      onClick={() => handleCheckIn(emp)}
                      className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#0D7A5F] px-5 py-3.5 text-base font-bold text-white transition-colors hover:bg-[#0A624C]"
                    >
                      <LogIn className="h-5 w-5" />
                      Check In Now
                    </button>
                  )}

                  {isCheckedIn && rec && (
                    <button
                      type="button"
                      onClick={() => handleCheckOut(emp, rec)}
                      className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#0F1E2E] px-5 py-3.5 text-base font-bold text-white transition-colors hover:bg-[#1E3349]"
                    >
                      <LogOut className="h-5 w-5" />
                      Check Out Now
                    </button>
                  )}

                  {(isCompleted || isAbsentOrLeave) && (
                    <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm font-semibold text-[#0D7A5F]">
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="h-4.5 w-4.5" />
                        Logged for today
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('ledger')}
                        className="text-[#0F1E2E] underline-offset-2 hover:underline"
                      >
                        View Sheet
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
