import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '../utils/cn';

const STYLES = {
  info: { box: 'border-navy-200 bg-navy-50 text-navy-900', icon: Info, iconColor: 'text-navy-600' },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-900', icon: CheckCircle2, iconColor: 'text-emerald-600' },
  warning: { box: 'border-amber-200 bg-amber-50 text-amber-900', icon: AlertTriangle, iconColor: 'text-amber-600' },
  error: { box: 'border-red-200 bg-red-50 text-red-900', icon: XCircle, iconColor: 'text-red-600' },
};

export default function Alert({ type = 'info', title, children, className, action }) {
  const { box, icon: Icon, iconColor } = STYLES[type];
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-xl border p-4 text-sm animate-fade-in', box, className)}>
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn('leading-relaxed', title && 'mt-1 opacity-90')}>{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}
