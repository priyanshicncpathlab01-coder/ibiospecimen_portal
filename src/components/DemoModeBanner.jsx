import { FlaskConical } from 'lucide-react';
import { IS_DEMO_MODE } from '../config';

export default function DemoModeBanner() {
  if (!IS_DEMO_MODE) return null;
  return (
    <div role="note" className="relative z-40 border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900 sm:text-sm">
      <FlaskConical className="mr-1.5 inline h-4 w-4 align-[-3px]" aria-hidden="true" />
      <strong>Demo mode</strong> — no backend connected. Accounts exist only in this browser tab, emails are simulated, and
      nothing here is secure. Set <code className="rounded bg-amber-200/70 px-1">VITE_AUTH_MODE=api</code> to use the real API.
    </div>
  );
}
