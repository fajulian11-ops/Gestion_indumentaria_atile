import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

const base = "min-h-11 min-w-0 rounded-[10px] border px-3 text-sm font-medium text-tinta read-only:bg-[#f4efea]";
const normal = "border-[#d9d0c7] bg-white";
const conError = "border-[#8c2323] bg-[#fff7f7]";
const etiqueta = "flex flex-col gap-1.5 text-xs font-semibold text-apagado";

function MensajeError({ id, texto }: { id: string; texto: string }) {
  return (
    <span id={id} className="text-xs font-medium text-[#8c2323]">
      {texto}
    </span>
  );
}

type TextProps = InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; error?: string };

export function TextField({ etiqueta: texto, error, className = "", ...props }: TextProps) {
  const idError = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className={etiqueta}>
        {texto}
        <input
          className={`${base} ${error ? conError : normal}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          {...props}
        />
      </label>
      {error && <MensajeError id={idError} texto={error} />}
    </div>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string; opciones: string[]; error?: string };

export function SelectField({ etiqueta: texto, opciones, error, className = "", ...props }: SelectProps) {
  const idError = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className={etiqueta}>
        {texto}
        <select
          className={`${base} ${error ? conError : normal}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          {...props}
        >
          {opciones.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      {error && <MensajeError id={idError} texto={error} />}
    </div>
  );
}

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { etiqueta: string; error?: string };

export function AreaField({ etiqueta: texto, error, className = "", ...props }: AreaProps) {
  const idError = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className={etiqueta}>
        {texto}
        <textarea
          rows={3}
          className={`${base} min-h-20 py-2.5 ${error ? conError : normal}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          {...props}
        />
      </label>
      {error && <MensajeError id={idError} texto={error} />}
    </div>
  );
}
