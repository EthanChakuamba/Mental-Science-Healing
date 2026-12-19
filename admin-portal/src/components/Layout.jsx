import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { setToken } from '../api.js';

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'M3 12h4l3 8 4-16 3 8h4' },
  { to: '/users', label: 'Users', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 7a4 4 0 1 0 0 .01 M22 21v-2a4 4 0 0 0-3-3.87' },
  { to: '/vouchers', label: 'QR & Vouchers', icon: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z' },
  { to: '/herbs', label: 'Herbs & Safety', icon: 'M12 22c6-4 8-9 8-14l-8-4-8 4c0 5 2 10 8 14z' },
  { to: '/content', label: 'Audio & Lessons', icon: 'M9 18V5l12-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0' },
  { to: '/subscriptions', label: 'Subscriptions', icon: 'M12 2v20 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { to: '/inbox', label: 'Healer Inbox', icon: 'M22 12h-6l-2 3h-4l-2-3H2 M5 5h14l3 7v7H2v-7z' },
];

function NavIcon({ path }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0">
      {path.split(' M').map((d, i) => (
        <path key={i} d={(i === 0 ? d : 'M' + d).trim()} />
      ))}
    </svg>
  );
}

export default function Layout() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const logout = () => {
    setToken(null);
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className={`bg-forest text-sand lg:w-64 shrink-0 ${open ? 'block' : 'hidden'} lg:block`}>
        <div className="px-5 py-6">
          <p className="font-serif text-xl">Mucusless Healing</p>
          <p className="text-xs text-sage-light mt-1">Healer's Admin Portal</p>
        </div>
        <nav className="px-3 pb-6 space-y-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  isActive ? 'bg-forest-soft text-white' : 'text-sage-light hover:bg-forest-deep hover:text-sand'
                }`
              }
            >
              <NavIcon path={item.icon} />
              {item.label}
            </NavLink>
          ))}
          <button onClick={logout} className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-terracotta-soft hover:bg-forest-deep mt-4">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="M16 17l5-5-5-5" />
              <path d="M21 12H9" />
            </svg>
            Sign out
          </button>
        </nav>
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden flex items-center justify-between bg-forest text-sand px-4 py-3">
        <span className="font-serif">Mucusless Healing Admin</span>
        <button onClick={() => setOpen(!open)} className="rounded-lg p-2 hover:bg-forest-deep min-h-[44px] min-w-[44px]">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      </div>

      <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
        <Outlet />
      </main>
    </div>
  );
}
