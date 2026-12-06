import { NavLink, Outlet } from 'react-router-dom';
import { navItems } from './nav';

export default function AppLayout() {
  return (
    <div className="flex min-h-screen flex-wrap">
      <aside className="w-full shrink-0 border-r border-line bg-white px-4 py-6 md:w-[220px]">
        <strong className="block px-3.5 pb-5 text-lg">Mi Tienda</strong>
        <nav className="flex flex-col gap-1">
          {navItems.map((i) => (
            <NavLink key={i.to} to={i.to}
              className={({ isActive }) =>
                `block rounded-lg px-3.5 py-3 text-sm ${isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-ink/80 hover:bg-canvas'}`}>
              {i.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-7 md:px-8">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
