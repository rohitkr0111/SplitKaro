import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { House, ChartNoAxesCombined, UsersRound, ReceiptText, UserRound } from 'lucide-react';
import { Brand } from './Brand';

const tabs = [
  { to: '/', name: 'Home', icon: House },
  { to: '/analytics', name: 'Analytics', icon: ChartNoAxesCombined },
  { to: '/groups', name: 'Groups', icon: UsersRound },
  { to: '/transactions', name: 'Activity', icon: ReceiptText },
  { to: '/profile', name: 'Profile', icon: UserRound },
];

export function Navbar() {
  const { pathname, search } = useLocation();
  const editing = new URLSearchParams(search).has('personal');
  useEffect(() => { window.scrollTo(0, 0); }, [pathname, editing]);

  return (
    <header className={'sk-nav print:hidden' + (editing ? ' is-editing' : '')}>
      <div>
        <Link to="/" aria-label="SplitKaro home" className="nav-brand"><Brand /></Link>
        <nav aria-label="Main navigation">
          {tabs.map(({ to, name, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) =>
              isActive || (pathname === '/tracker' && to === '/analytics') ? 'selected' : ''}>
              <Icon size={22} strokeWidth={1.9} />
              {name}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
