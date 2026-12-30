import { Fuel, Clock, FileSpreadsheet, CalendarDays, FileText } from 'lucide-react';
import { ORGANIZATION_NAME } from '../utils/dateAndImage';
import { PWAInstallButton } from './PWAInstallButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({ onSignIn, isSigningIn, notice }: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111827]">
      <div className="mx-auto grid min-h-screen max-w-[1440px] grid-cols-1 items-stretch lg:grid-cols-12">
        {/* Left column: Architectural auth panel */}
        <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-7 lg:px-16 lg:py-12">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F1E2E] text-white">
              <Fuel className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-semibold tracking-tight text-[#0F1E2E] whitespace-nowrap">
              {ORGANIZATION_NAME}
            </span>
          </div>

          <div className="my-12 max-w-xl">
            <p className="text-xs font-medium text-[#0D7A5F]">
              Staff Operations & Shift Attendance Portal
            </p>
            <h1 className="mt-3 font-display text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.1] tracking-tight text-[#0F1E2E] [text-wrap:balance]">
              Real-time employee attendance synced with Google Workspace.
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-[#4B5563]">
              Sign in with your organization Google account to connect your live attendance spreadsheet in Google Sheets, archive exported PDF reports in Google Drive, and sync shifts with Google Calendar.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-[#E5E7EB] pt-7 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7A5F]" />
                <div>
                  <div className="text-sm font-medium text-[#111827]">Quick Shift Check-In</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#6B7280]">
                    Log day (8 AM–7 PM) and night (7 PM–8 AM) shift arrivals, departures, and total hours.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7A5F]" />
                <div>
                  <div className="text-sm font-medium text-[#111827]">Live Google Sheet Ledger</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#6B7280]">
                    Automatically read and update employee rosters and daily check-in/out logs.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7A5F]" />
                <div>
                  <div className="text-sm font-medium text-[#111827]">Google Calendar Shifts</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#6B7280]">
                    Schedule morning, evening, and night shifts and track station summaries on Calendar.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7A5F]" />
                <div>
                  <div className="text-sm font-medium text-[#111827]">Exportable PDF Reports</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#6B7280]">
                    Generate formatted station reports to download locally or archive in Google Drive.
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-9 flex flex-col items-start gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Connecting Google account...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>
                <PWAInstallButton variant="primary" />
              </div>

              {notice && (
                <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                  {notice}
                </p>
              )}

              <p className="text-xs text-[#6B7280]">
                Requests access only to files created by this app in Drive, Google Sheets, and Calendar events.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280]">
            <span>{ORGANIZATION_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>Day Shift 8:00 AM – 7:00 PM</span>
            <span aria-hidden="true">·</span>
            <span>Night Shift 7:00 PM – 8:00 AM</span>
          </div>
        </div>

        {/* Right column: Full-height architectural canopy image */}
        <div className="relative hidden overflow-hidden bg-[#0F1E2E] lg:col-span-5 lg:block">
          <img
            src="/src/assets/images/station_canopy_hero_1798668616788.jpg"
            alt="Modern highway filling station canopy in morning daylight"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F1E2E]/85 via-[#0F1E2E]/20 to-transparent" />
          <div className="absolute bottom-8 left-8 right-8 text-white">
            <p className="font-display text-lg font-semibold leading-snug">
              Real-time shift tracking built for 24-hour station operations.
            </p>
            <p className="mt-1.5 text-xs text-[#D1D5DB]">
              Google Drive · Google Sheets · Google Calendar · Exportable PDF Ledger
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
