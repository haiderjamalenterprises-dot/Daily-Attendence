import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#B45309] px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
      role="status"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline — Showing cached app shell</span>
    </div>
  );
}
