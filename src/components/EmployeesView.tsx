import { useState } from 'react';
import {
  UserPlus,
  Pencil,
  Trash2,
  X,
  User,
} from 'lucide-react';
import {
  EMPLOYEE_ROLES,
  Employee,
  SHIFT_DEFINITIONS,
  ShiftName,
} from '../types';
import { getTodayISO } from '../utils/dateAndImage';

interface EmployeesViewProps {
  employees: Employee[];
  onSaveEmployee: (employee: Employee, isEdit: boolean) => void;
  onDeleteEmployee: (employee: Employee) => void;
}

export function EmployeesView({
  employees,
  onSaveEmployee,
  onDeleteEmployee,
}: EmployeesViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);

  const [employeeCode, setEmployeeCode] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<string>('Fuel Attendant');
  const [shift, setShift] = useState<ShiftName>('Day');
  const [phone, setPhone] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [formError, setFormError] = useState<string | null>(null);

  const openAdd = () => {
    const nextNum = employees.length + 1;
    const defaultCode = `HJ-${String(nextNum).padStart(3, '0')}`;
    setEditing(null);
    setEmployeeCode(defaultCode);
    setName('');
    setRole('Fuel Attendant');
    setShift('Day');
    setPhone('');
    setHourlyRate('');
    setStatus('Active');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setEmployeeCode(emp.employeeCode);
    setName(emp.name);
    setRole(emp.role);
    setShift(emp.shift);
    setPhone(emp.phone);
    setHourlyRate(emp.hourlyRate > 0 ? String(emp.hourlyRate) : '');
    setStatus(emp.status);
    setFormError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = employeeCode.trim().toUpperCase();
    const trimmedName = name.trim();
    if (!trimmedCode || !trimmedName) {
      setFormError('Employee code and full name are required.');
      return;
    }
    if (
      !editing &&
      employees.some((emp) => emp.employeeCode.toLowerCase() === trimmedCode.toLowerCase())
    ) {
      setFormError(`Employee code "${trimmedCode}" already exists.`);
      return;
    }

    const emp: Employee = editing
      ? {
          ...editing,
          employeeCode: trimmedCode,
          name: trimmedName,
          role,
          shift,
          phone: phone.trim(),
          hourlyRate: Number(hourlyRate) || 0,
          status,
        }
      : {
          employeeCode: trimmedCode,
          name: trimmedName,
          role,
          shift,
          phone: phone.trim(),
          hourlyRate: Number(hourlyRate) || 0,
          status,
          drivePhotoFileId: '',
          createdAt: getTodayISO(),
        };

    closeModal();
    onSaveEmployee(emp, Boolean(editing));
  };

  const filtered = employees.filter((emp) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${emp.name} ${emp.employeeCode} ${emp.role} ${emp.shift} ${emp.phone}`
      .toLowerCase()
      .includes(q);
  });

  const activeCount = employees.filter((e) => e.status === 'Active').length;

  return (
    <div className="animate-panel space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCE1E8] pb-5 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-[#64748B] tabular-nums">
            {activeCount} active staff · {employees.length} total in Google Sheet
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0F1E2E]">
            Employees Directory
          </h2>
          <p className="mt-1 text-base text-[#475569]">
            Manage station staff roster synced directly with the Google Sheets Employees tab.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter employees..."
            className="w-60 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-base text-[#0F172A] focus:border-[#0D7A5F] focus:outline-none"
          />
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#0D7A5F] px-5 py-2.5 text-base font-semibold text-white transition-colors hover:bg-[#0A624C]"
          >
            <UserPlus className="h-5 w-5" />
            Add Employee
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E5E7EB] bg-white px-6 py-12 text-center">
          <User className="mx-auto h-9 w-9 text-[#9CA3AF]" />
          <h3 className="mt-3 font-display text-base font-semibold text-[#0F1E2E]">
            {employees.length === 0 ? 'No employees added yet' : 'No matching employees'}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[#6B7280]">
            {employees.length === 0
              ? 'Add your forecourt attendants, cashiers, supervisors, and security staff to begin tracking attendance.'
              : 'Try clearing the search query to see your full roster.'}
          </p>
          {employees.length === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A624C]"
            >
              <UserPlus className="h-4 w-4" />
              Add First Employee
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#DCE1E8] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-[#DCE1E8] bg-[#F8FAFC] text-sm font-semibold text-[#475569]">
                <tr>
                  <th className="px-5 py-4">Code</th>
                  <th className="px-4 py-4">Employee Name</th>
                  <th className="px-4 py-4">Role</th>
                  <th className="px-4 py-4">Shift</th>
                  <th className="px-4 py-4">Phone</th>
                  <th className="px-4 py-4 text-right">Hourly Rate</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((emp) => (
                  <tr key={emp.employeeCode} className="hover:bg-[#F8FAFC]">
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-sm font-semibold text-[#334155] tabular-nums">
                      {emp.employeeCode}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-base font-bold text-[#0F1E2E]">
                      {emp.name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-[#334155]">
                      {emp.role}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm text-[#475569]">
                      {emp.shift} ({SHIFT_DEFINITIONS[emp.shift].label})
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-mono text-sm text-[#475569] tabular-nums">
                      {emp.phone || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-mono text-sm font-semibold text-[#0F1E2E] tabular-nums">
                      {emp.hourlyRate > 0 ? `PKR ${emp.hourlyRate}` : '—'}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-4 text-sm font-bold ${
                        emp.status === 'Active' ? 'text-[#0D7A5F]' : 'text-[#64748B]'
                      }`}
                    >
                      {emp.status}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(emp)}
                          className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                          aria-label={`Edit ${emp.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEmployee(emp)}
                          className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                          aria-label={`Delete ${emp.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E2E]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-panel max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <h3 className="font-display text-lg font-semibold text-[#0F1E2E]">
                {editing ? `Edit ${editing.name}` : 'Add New Employee'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Employee Code</label>
                  <input
                    type="text"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    disabled={Boolean(editing)}
                    placeholder="e.g. HJ-001"
                    required
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 font-mono text-sm text-[#111827] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    required
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#111827]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827]"
                  >
                    {EMPLOYEE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Assigned Shift</label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value as ShiftName)}
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827]"
                  >
                    {(Object.keys(SHIFT_DEFINITIONS) as ShiftName[]).map((s) => (
                      <option key={s} value={s}>
                        {s} ({SHIFT_DEFINITIONS[s].label})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="03xx-xxxxxxx"
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Hourly Rate (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-2 font-mono text-sm text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                    className="mt-1 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827]"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {formError && <p className="text-xs text-[#B91C1C]">{formError}</p>}

              <div className="flex items-center justify-end gap-2.5 border-t border-[#E5E7EB] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A624C]"
                >
                  {editing ? 'Review Update' : 'Review & Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
