import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV = {
  admin: [
    { to: '/admin/upload', label: 'Upload Requests' },
    { to: '/admin/new', label: 'Single Request' },
    { to: '/admin/requests', label: 'Manage Requests' },
  ],
  supplier: [{ to: '/supplier', label: 'Open Requests', end: true }],
};

export function Logo() {
  return (
    <span className="logo">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <path d="M11 7c0 6 10 6 10 12s-10 6-10 6M21 7c0 6-10 6-10 12" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
      <span className="logo-text">
        <strong>iBio</strong>Specimen
      </span>
    </span>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = NAV[user?.role] || [];

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <Logo />
          <button className="menu-toggle" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label="Menu">
            ☰
          </button>
          <nav className={`nav ${menuOpen ? 'is-open' : ''}`} onClick={() => setMenuOpen(false)}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}>
                {l.label}
              </NavLink>
            ))}
            <div className="nav-user">
              <span className="nav-user-name">
                {user?.name}
                <small>{user?.role === 'admin' ? 'Admin' : user?.company || 'Supplier'}</small>
              </span>
              <button className="btn btn-ghost btn-sm" onClick={logout}>
                Log out
              </button>
            </div>
          </nav>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
