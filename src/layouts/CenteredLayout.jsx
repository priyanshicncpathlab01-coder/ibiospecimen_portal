import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import { cn } from '../utils/cn';

/** Single centered column with a soft gradient backdrop — used by signup and verification screens. */
export default function CenteredLayout({ children, headerRight, maxWidth = 'max-w-3xl' }) {
  return (
    // overflow-clip (not hidden): a hidden-overflow box can still be scrolled by focus(), shifting the page.
    <div className="relative min-h-screen overflow-clip bg-slate-50">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-navy-50 via-cyan-50/40 to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl" aria-hidden="true" />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
        <Link to="/" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500">
          <Logo />
        </Link>
        {headerRight}
      </header>

      <main className={cn('relative mx-auto w-full px-4 pb-16 pt-4 sm:px-8 sm:pt-8', maxWidth)}>
        <div className="animate-fade-in">{children}</div>
      </main>
    </div>
  );
}
