import { statusLabels } from '@/lib/api';

const statusStyles: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  submitted: 'bg-amber-50 text-amber-700 border-amber-200',
  audited: 'bg-blue-50 text-blue-700 border-blue-200',
  locked: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-blue-50 text-blue-700 border-blue-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

interface StatusBadgeProps {
  status: string;
  customLabels?: Record<string, string>;
}

export default function StatusBadge({ status, customLabels }: StatusBadgeProps) {
  const label = customLabels?.[status] || statusLabels[status] || status;
  const style = statusStyles[status] || 'bg-slate-100 text-slate-600 border-slate-200';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}>
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
        status === 'locked' || status === 'audited' || status === 'active' || status === 'completed'
          ? 'bg-current opacity-70'
          : status === 'submitted'
          ? 'bg-current opacity-70 animate-pulse'
          : 'bg-current opacity-70'
      }`} />
      {label}
    </span>
  );
}
