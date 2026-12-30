import { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'sidebar' | 'compact';
  className?: string;
}

export function PWAInstallButton({
  variant = 'compact',
  className = '',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide when already launched as an installed app
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const label = isInstallable ? 'Install App' : isIOS ? 'Install on iPhone' : 'Install App';

  const buttonClasses =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0F1E2E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3349]'
      : variant === 'sidebar'
      ? 'flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0D7A5F] px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A624C]'
      : 'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0D7A5F] px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0A624C]';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${buttonClasses} ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E2E]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="animate-panel w-full max-w-md rounded-2xl border border-[#DCE1E8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F0] text-[#0D7A5F]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="install-guide-title"
                    className="font-display text-xl font-bold text-[#0F1E2E]"
                  >
                    Install HJ Station App
                  </h3>
                  <p className="mt-1 text-sm text-[#475569]">
                    Add Haider Jamal Filling Station directly to your phone home screen for one-tap full-screen access.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label="Close install guide"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {isIOS ? (
                <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#334155]">
                  <p className="font-semibold text-[#0F1E2E]">On iPhone / iPad (Safari):</p>
                  <div className="flex items-center gap-2.5">
                    <Share className="h-4 w-4 shrink-0 text-[#0D7A5F]" />
                    <span>1. Tap the <strong>Share</strong> button in Safari.</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <PlusSquare className="h-4 w-4 shrink-0 text-[#0D7A5F]" />
                    <span>2. Scroll down and tap <strong>Add to Home Screen</strong>.</span>
                  </div>
                  <p className="pl-6">3. Tap <strong>Add</strong> in the top-right corner.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#334155]">
                    <p className="font-semibold text-[#0F1E2E]">On Android (Chrome):</p>
                    <p>1. Open the app in Chrome on your phone.</p>
                    <p>2. Tap the <strong>⋮ Menu</strong> icon in the top-right corner.</p>
                    <p>3. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                  </div>
                  <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#334155]">
                    <p className="font-semibold text-[#0F1E2E]">On iPhone / iPad (Safari):</p>
                    <p>1. Tap the <strong>Share</strong> button in Safari.</p>
                    <p>2. Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-xl bg-[#0F1E2E] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E3349]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
