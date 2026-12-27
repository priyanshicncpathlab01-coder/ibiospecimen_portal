import { Loader2 } from 'lucide-react';

export default function FullPageLoader({ label = 'Loading your workspace…' }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-500" role="status">
      <Loader2 className="h-7 w-7 animate-spin text-navy-600" aria-hidden="true" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
