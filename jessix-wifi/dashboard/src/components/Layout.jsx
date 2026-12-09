import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

const ADMIN_NAV = [
  ['/admin', 'Overview', '▦'],
  ['/admin/transactions', 'Transactions', '⇄'],
  ['/admin/sell', 'Cash sale', '＋'],
  ['/admin/access-codes', 'Access codes', '⚿'],
  ['/admin/vouchers', 'Vouchers', '▤'],
  ['/admin/sessions', 'Online now', '◉'],
  ['/admin/customers', 'Customers', '☺'],
  ['/admin/vendors', 'Vendors', '⚑'],
  ['/admin/settlements', 'Settlements', '₿'],
  ['/admin/sites', 'Sites & routers', '⌂'],
  ['/admin/packages', 'Packages', '◷'],
  ['/admin/users', 'Admin users', '⚙'],
];

const VENDOR_NAV = [
  ['/vendor', 'Overview', '▦'],
  ['/vendor/sell', 'Cash sale', '＋'],
  ['/vendor/vouchers', 'Vouchers', '▤'],
  ['/vendor/transactions', 'Sales', '⇄'],
  ['/vendor/access-codes', 'Access codes', '⚿'],
  ['/vendor/sessions', 'Online now', '◉'],
  ['/vendor/sites', 'My sites', '⌂'],
  ['/vendor/account', 'My earnings', '₿'],
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = user.role === 'admin' ? ADMIN_NAV : VENDOR_NAV;
  return (
    <div className={`shell ${open ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-logo" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 18.5a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5Zm-4.6-3.3a6.5 6.5 0 0 1 9.2 0l-1.4 1.4a4.5 4.5 0 0 0-6.4 0l-1.4-1.4Zm-3.2-3.2a11 11 0 0 1 15.6 0l-1.4 1.4a9 9 0 0 0-12.8 0L4.2 12Zm-3.2-3.2a15.5 15.5 0 0 1 22 0l-1.4 1.4a13.5 13.5 0 0 0-19.2 0L1 8.8Z" /></svg>
          </span>
          <div>
            <strong>Jessix WiFi</strong>
            <span>{user.role === 'admin' ? 'Administrator' : 'Vendor'}</span>
          </div>
        </div>
        <nav onClick={() => setOpen(false)}>
          {nav.map(([to, label, icon]) => (
            <NavLink key={to} to={to} end={to === '/admin' || to === '/vendor'}>
              <span className="nav-icon" aria-hidden="true">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who">
            <strong>{user.name}</strong>
            <span>{user.vendor_name || user.email}</span>
          </div>
          <NavLink to={`/${user.role}/password`} onClick={() => setOpen(false)}>Change password</NavLink>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label="Menu">☰</button>
          <strong>Jessix WiFi</strong>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      {open && <div className="nav-scrim" onClick={() => setOpen(false)} />}
    </div>
  );
}
