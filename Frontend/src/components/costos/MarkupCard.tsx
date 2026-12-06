import { useState } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import { useDatos } from "../../store/DatosContext";
import { aEntero, mensajeError } from "../../utils/format";

// Recargo general sobre el costo (con él el servidor calcula el precio recomendado de cada prenda). Se guarda con su propio botón.
export default function MarkupCard() {
  const { config, guardarConfiguracion } = useDatos();
  const [valor, setValor] = useState(String(config.recargo));
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const n = aEntero(valor);
  const cambia = valor.trim() !== "" && n !== config.recargo;

  const guardar = async () => {
    if (Number.isNaN(n)) return setError("Escribí un porcentaje.");
    setError("");
    setGuardando(true);
    try {
      await guardarConfiguracion({ recargo: n });
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Card className="max-sm:p-4">
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-apagado sm:text-[13px]">
        Porcentaje de recargo sobre el costo
        <input
          type="text"
          inputMode="numeric"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          aria-invalid={error ? true : undefined}
          className={`mt-1 min-h-12 min-w-0 rounded-[10px] border bg-white px-3 text-[22px] font-bold text-tinta ${error ? "border-[#8c2323]" : "border-[#d9d0c7]"}`}
        />
        {error && <span className="text-xs font-medium text-[#8c2323]">{error}</span>}
      </label>
      {cambia && (
        <Button className="mt-2.5 min-h-10 w-full" disabled={guardando} onClick={() => void guardar()}>
          {guardando ? "Guardando…" : "Guardar recargo"}
        </Button>
      )}
    </Card>
  );
}
