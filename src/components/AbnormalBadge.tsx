import { AlertTriangle, CheckCircle } from 'lucide-react';

interface AbnormalBadgeProps {
  isAbnormal: number | boolean;
  reason?: string;
}

export default function AbnormalBadge({ isAbnormal, reason }: AbnormalBadgeProps) {
  if (isAbnormal) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-red-50 text-red-700 border border-red-200"
        title={reason || '数据异常'}
      >
        <AlertTriangle className="w-3 h-3" />
        异常
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
      <CheckCircle className="w-3 h-3" />
      正常
    </span>
  );
}
