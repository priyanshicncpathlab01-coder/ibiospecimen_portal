import { Link } from 'react-router-dom';
import { Globe2, Lock, ShieldCheck } from 'lucide-react';
import Logo from '../components/Logo';
import MolecularIllustration from '../components/MolecularIllustration';
import { cn } from '../utils/cn';

const BENEFITS = [
  {
    
    icon: ShieldCheck,
    title: 'Verified research partners',
    text: 'Every organization is reviewed before it can transact on the network.',
  },
  {
    icon: Globe2,
    title: 'Global specimen discovery',
    text: 'Search biobanks, hospitals and providers across regions in one place.',
  },
  {
    icon: Lock,
    title: 'Secure collaboration workflows',
    text: 'Structured requests, approvals and documentation for every project.',
  },
];

function BrandPanel() {
  return (
    <aside className="relative overflow-clip bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 text-white">
      <MolecularIllustration className="pointer-events-none absolute -right-24 -top-10 h-[520px] w-[540px] opacity-60 lg:-right-16 lg:top-auto lg:bottom-[-60px]" />
      <div className="pointer-events-none absolute -left-32 top-1/3 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" aria-hidden="true" />

      <div className="relative flex h-full flex-col px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
        <Link to="/login" className="w-fit rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
          <Logo inverted />
        </Link>

        <div className="mt-8 max-w-lg lg:mt-auto">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-cyan-100 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" aria-hidden="true" />
            B2B biomedical research marketplace
          </p>
          <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
            Connecting Global Research.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-navy-100 sm:text-base">
            We connect verified pharmaceutical, biotech, CRO, hospital and academic teams with trusted biobanks, specimen
            providers and laboratory services — so the right samples reach the right studies, compliantly.
          </p>
        </div>

        <ul className="mt-8 grid gap-4 sm:grid-cols-3 lg:mb-auto lg:mt-10 lg:grid-cols-1 lg:gap-5">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                <Icon className="h-5 w-5 text-cyan-300" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-0.5 hidden text-sm text-navy-200 lg:block">{text}</p>
              </div>
            </li>
          ))}
        </ul>

        <p className="mt-10 hidden text-xs text-navy-300 lg:block">
          © {new Date().getFullYear()} · Access is limited to verified organizations.
        </p>
      </div>
    </aside>
  );
}

/** Two-column layout on desktop; brand panel stacks above the form on mobile. */
export default function AuthLayout({ children, className }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <BrandPanel />
      <main className={cn('flex items-center justify-center bg-gradient-to-b from-slate-50 to-white px-4 py-10 sm:px-8 lg:py-16', className)}>
        <div className="w-full max-w-md animate-fade-in">{children}</div>
      </main>
    </div>
  );
}
