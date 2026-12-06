import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-tight">Página no encontrada</h1>
      <p className="mt-2 text-sm text-apagado">La dirección no existe.</p>
      <Link to="/" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-bordo underline">
        Volver al Dashboard
      </Link>
    </div>
  );
}
