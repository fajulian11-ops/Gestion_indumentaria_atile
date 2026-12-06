import { useId, useState } from "react";
import { normalizar, pesos } from "../../utils/format";
import type { Producto } from "../../types";

type Props = {
  /** Prendas que se pueden vender (activas y con precio). */
  productos: Producto[];
  onElegir: (p: Producto) => void;
  error?: string;
};

const MAXIMO = 8;

// Buscador de texto: se escribe el nombre (o el código) y se elige la prenda de la lista. Talle, color y cantidad se eligen después, en su renglón.
export default function BuscadorPrenda({ productos, onElegir, error }: Props) {
  const [texto, setTexto] = useState("");
  const [activa, setActiva] = useState(0);
  const idLista = useId();
  const idError = useId();

  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  const resultados = palabras.length
    ? productos.filter((p) => palabras.every((w) => normalizar(`${p.nombre} ${p.codigo} ${p.categoria}`).includes(w))).slice(0, MAXIMO)
    : [];
  const abierta = palabras.length > 0;

  const elegir = (p: Producto) => {
    onElegir(p);
    setTexto("");
    setActiva(0);
  };

  return (
    <div className="relative flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-apagado">
        Agregar prenda
        <input
          type="search"
          role="combobox"
          aria-expanded={abierta}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={abierta && resultados[activa] ? `${idLista}-${resultados[activa].id}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          placeholder="Escribí el nombre de la prenda"
          className={`min-h-11 rounded-[10px] border px-3 text-sm font-medium text-tinta ${error ? "border-[#8c2323] bg-[#fff7f7]" : "border-[#d9d0c7] bg-white"}`}
          value={texto}
          onChange={(e) => { setTexto(e.target.value); setActiva(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActiva((a) => Math.min(a + 1, resultados.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActiva((a) => Math.max(a - 1, 0)); }
            if (e.key === "Enter") { e.preventDefault(); const p = resultados[activa]; if (p && p.variantes.some((v) => v.stock > 0)) elegir(p); }
            if (e.key === "Escape" && texto) { e.preventDefault(); e.stopPropagation(); setTexto(""); }
          }}
        />
      </label>
      {error && <span id={idError} className="text-xs font-medium text-[#8c2323]">{error}</span>}
      {abierta && (
        <ul id={idLista} role="listbox" aria-label="Prendas encontradas" className="rounded-[10px] border border-borde bg-white p-1 shadow-[0_6px_18px_rgba(34,29,27,0.08)]">
          {resultados.length === 0 && <li className="px-2.5 py-2 text-sm text-apagado">No hay prendas con ese nombre.</li>}
          {resultados.map((p, i) => {
            const stock = p.variantes.reduce((s, v) => s + v.stock, 0);
            return (
              <li
                key={p.id}
                id={`${idLista}-${p.id}`}
                role="option"
                aria-selected={i === activa}
                aria-disabled={stock === 0}
                onMouseEnter={() => setActiva(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => stock > 0 && elegir(p)}
                className={`flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 text-sm ${i === activa ? "bg-[#f7e9ee]" : ""} ${stock === 0 ? "cursor-not-allowed opacity-50" : ""}`}
              >
                <span className="min-w-0 truncate"><b className="font-semibold">{p.nombre}</b> <span className="text-xs text-apagado">{p.codigo}</span></span>
                <span className="shrink-0 text-xs text-apagado">{pesos(p.precio)} · {stock === 0 ? "sin stock" : `${stock} en stock`}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
