import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import Button from "../../components/ui/Button";
import SupplierFormModal from "../../components/compras/SupplierFormModal";

const secciones = [
  { to: "/compras", label: "Compras", subtitulo: "Compras mayoristas y costo real de cada prenda", nuevoProveedor: true },
  { to: "/compras/lotes", label: "Lotes y costos", subtitulo: "Historial de lotes y costos reales", nuevoProveedor: false },
  { to: "/compras/proveedores", label: "Proveedores", subtitulo: "A quiénes les compran y cuánto", nuevoProveedor: true },
];

export default function ComprasLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [nuevoProveedor, setNuevoProveedor] = useState(false);
  const actual = secciones.find((s) => s.to === pathname.replace(/\/$/, "")) ?? secciones[0];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Compras y proveedores</h1>
          <p className="mt-1 text-xs text-apagado">{actual.subtitulo}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {actual.nuevoProveedor && <Button variante="secundario" onClick={() => setNuevoProveedor(true)}>Nuevo proveedor</Button>}
          <Button onClick={() => navigate("/compras?nueva=1")}>Nueva compra</Button>
        </div>
      </header>

      <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto border-b border-borde">
        {secciones.map((s) => (
          <NavLink
            key={s.to}
            to={s.to}
            end
            className={({ isActive }) =>
              `-mb-px whitespace-nowrap border-b-[3px] px-4.5 py-3 text-sm font-semibold ${
                isActive ? "border-bordo text-bordo" : "border-transparent text-apagado hover:text-tinta"
              }`
            }
          >
            {s.label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
      {nuevoProveedor && <SupplierFormModal onCerrar={() => setNuevoProveedor(false)} />}
    </div>
  );
}
