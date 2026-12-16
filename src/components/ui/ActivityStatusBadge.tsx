import type { ActivityStatusDoc } from '../../types/sarpras';
import { formatWibDateTime } from '../../utils/formatters';

interface ActivityStatusBadgeProps {
  status: ActivityStatusDoc | null;
  fallbackIso?: string;
}

export function ActivityStatusBadge({
  status,
  fallbackIso,
}: ActivityStatusBadgeProps) {
  const formattedTime = formatWibDateTime(status?.updatedAt || fallbackIso);
  const actor = status?.actor || 'Pengunjung';

  return (
    <div
      className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-slate-600 shadow-[0_4px_20px_-2px_rgba(15,23,42,0.05)] border border-slate-100 max-w-full"
      title={status?.action ? `Aktivitas terakhir: ${status.action}` : undefined}
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
      </span>
      <span className="truncate">
        <span className="hidden sm:inline">Terakhir diakses &amp; diperbarui: </span>
        <span className="font-semibold text-[#0F172A] font-mono tabular-nums">
          {formattedTime}
        </span>
        <span className="mx-1 text-slate-300">•</span>
        <span>
          oleh{' '}
          <strong className="font-semibold text-[#2563EB]">{actor}</strong>
        </span>
      </span>
    </div>
  );
}
