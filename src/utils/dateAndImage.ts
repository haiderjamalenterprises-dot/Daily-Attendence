import { AttendanceRecord, AttendanceStatus, SHIFT_DEFINITIONS, ShiftName } from '../types';

export const ORGANIZATION_NAME = 'Haider Jamal Filling Station';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatTimeDisplay(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return '—';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDateReadable(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

export function timeToMinutes(hhmm: string): number | null {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function calculateWorkedHours(checkIn: string, checkOut: string): number {
  const start = timeToMinutes(checkIn);
  const end = timeToMinutes(checkOut);
  if (start === null || end === null) return 0;
  let diff = end - start;
  // Support overnight night shifts (e.g., 19:00 to 08:00)
  if (diff < 0) diff += 24 * 60;
  if (diff === 0 || diff > 20 * 60) return 0;
  return Math.round((diff / 60) * 100) / 100;
}

export function deriveCheckInStatus(shift: ShiftName, checkInTime: string): AttendanceStatus {
  const def = SHIFT_DEFINITIONS[shift];
  const scheduled = timeToMinutes(def.start);
  const actual = timeToMinutes(checkInTime);
  if (scheduled === null || actual === null) return 'Present';

  let delta = actual - scheduled;
  // Handle night shift early/late around midnight
  if (shift === 'Night') {
    if (delta < -720) delta += 1440;
    if (delta > 720) delta -= 1440;
  }

  return delta > def.graceMinutes ? 'Late' : 'Present';
}

export function inferCurrentShift(): ShiftName {
  const hour = new Date().getHours();
  if (hour >= 8 && hour < 19) return 'Day';
  return 'Night';
}

export function buildShiftDateRange(dateISO: string, shift: ShiftName): { startISO: string; endISO: string } {
  const def = SHIFT_DEFINITIONS[shift];
  const [y, m, d] = dateISO.split('-').map(Number);
  const [sh, sm] = def.start.split(':').map(Number);
  const [eh, em] = def.end.split(':').map(Number);

  const startDate = new Date(y, m - 1, d, sh, sm, 0);
  const endDate = new Date(y, m - 1, d, eh, em, 0);
  if (endDate <= startDate) {
    endDate.setDate(endDate.getDate() + 1);
  }
  return {
    startISO: startDate.toISOString(),
    endISO: endDate.toISOString(),
  };
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  return trimmed;
}

export function generateRecordId(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ATT-${stamp}-${rand}`;
}

export async function resizeImageToJpegDataUrl(
  source: HTMLVideoElement | HTMLImageElement | Blob,
  maxWidth = 480,
  quality = 0.82
): Promise<string> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for image processing.');
  }

  let srcW = 0;
  let srcH = 0;
  let drawable: CanvasImageSource;

  if (source instanceof HTMLVideoElement) {
    srcW = source.videoWidth;
    srcH = source.videoHeight;
    drawable = source;
  } else if (source instanceof HTMLImageElement) {
    srcW = source.naturalWidth || source.width;
    srcH = source.naturalHeight || source.height;
    drawable = source;
  } else {
    const objectUrl = URL.createObjectURL(source);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Unable to decode image file.'));
        el.src = objectUrl;
      });
      srcW = img.naturalWidth;
      srcH = img.naturalHeight;
      const scale = Math.min(1, maxWidth / Math.max(srcW, srcH));
      canvas.width = Math.max(1, Math.round(srcW * scale));
      canvas.height = Math.max(1, Math.round(srcH * scale));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', quality);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (!srcW || !srcH) {
    throw new Error('Image source has zero dimensions.');
  }

  const scale = Math.min(1, maxWidth / Math.max(srcW, srcH));
  canvas.width = Math.max(1, Math.round(srcW * scale));
  canvas.height = Math.max(1, Math.round(srcH * scale));
  ctx.drawImage(drawable, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function exportAttendanceCsv(records: AttendanceRecord[], filename: string): void {
  const headers = [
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
  ];

  const escapeCsv = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) => [
    r.recordId,
    r.date,
    r.employeeCode,
    r.employeeName,
    r.role,
    r.shift,
    r.checkIn,
    r.checkOut,
    r.hours.toFixed(2),
    r.status,
    r.method,
    r.confidence !== null ? r.confidence.toFixed(0) : '',
    r.notes,
  ]);

  const csvContent = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getStatusColorClass(status: AttendanceStatus): string {
  switch (status) {
    case 'Present':
      return 'text-[#0D7A5F]';
    case 'Late':
      return 'text-[#B45309]';
    case 'Absent':
      return 'text-[#B91C1C]';
    case 'Half Day':
      return 'text-[#1D4ED8]';
    case 'On Leave':
      return 'text-[#4B5563]';
    default:
      return 'text-[#374151]';
  }
}

export function formatBytes(bytesStr?: string): string {
  if (!bytesStr) return '—';
  const bytes = Number(bytesStr);
  if (Number.isNaN(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
