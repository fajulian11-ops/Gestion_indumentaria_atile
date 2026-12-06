import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { useSesion } from "../../store/Sesion";
import { mensajeError } from "../../utils/format";
import { destinoSeguro } from "../../utils/navegacion";

// Pantalla de inicio de sesión. Los campos usan autocomplete="username" / "current-password" para que el gestor
// de contraseñas del navegador o del celular las guarde y las complete; no se bloquea pegar.
export default function Login() {
  const { sesion, iniciar } = useSesion();
  const location = useLocation();
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Si ya hay sesión, a donde quería ir (o al inicio).
  const destino = destinoSeguro((location.state as { desde?: unknown } | null)?.desde);
  if (sesion.estado === "activa") return <Navigate to={destino} replace />;
  const aviso = sesion.estado === "sin-sesion" ? sesion.aviso : undefined;

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    if (!usuario.trim() || !contrasena) return setError("Escribí tu usuario y tu contraseña.");
    setError("");
    setEnviando(true);
    try {
      await iniciar(usuario.trim(), contrasena);
    } catch (err) {
      setError(mensajeError(err));
      setContrasena("");
      setEnviando(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-fondo px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="font-serif text-[26px] leading-tight text-tinta">Gestión de indumentaria</div>
          <p className="mt-1.5 text-sm text-apagado">Iniciá sesión para continuar</p>
        </div>

        <form onSubmit={entrar} method="post" noValidate className="flex flex-col gap-4 rounded-2xl border border-borde bg-white p-6 shadow-[0_1px_2px_rgba(34,29,27,0.04)]">
          {aviso && <Aviso tipo="aviso">{aviso}</Aviso>}
          <TextField
            etiqueta="Usuario"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            maxLength={50}
            autoFocus
          />
          <div className="relative">
            <TextField
              etiqueta="Contraseña"
              name="password"
              type={verClave ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              maxLength={200}
              className="[&_input]:pr-12"
            />
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={verClave}
              className="absolute bottom-0 right-0 grid size-11 place-items-center rounded-[10px] text-apagado hover:text-tinta"
            >
              {verClave ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
            </button>
          </div>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Button type="submit" disabled={enviando} className="mt-1 w-full">
            {enviando ? "Entrando…" : "Entrar"}
          </Button>
        </form>
        <p className="mt-4 text-center text-xs text-apagado">¿Te olvidaste la contraseña? Pedile a quien administra el sistema que la cambie.</p>
      </div>
    </main>
  );
}
