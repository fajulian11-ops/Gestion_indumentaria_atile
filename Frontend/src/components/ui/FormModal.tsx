import { useState, type FormEvent, type ReactNode } from "react";
import Aviso from "./Aviso";
import Button from "./Button";
import Modal from "./Modal";
import { mensajeError } from "../../utils/format";

type Props = {
  titulo: string;
  textoGuardar: string;
  /** Devuelve true si los datos son válidos y la operación se completó: entonces se cierra la ventana. Si falla, se muestra el error del servidor. */
  onGuardar: () => boolean | Promise<boolean>;
  onCerrar: () => void;
  children: ReactNode;
  /** Ancho máximo de la ventana en píxeles (por defecto el de las ventanas chicas). */
  ancho?: number;
  /** Texto del botón que cierra sin guardar (por defecto "Cancelar"). */
  textoCerrar?: string;
};

export default function FormModal({ titulo, textoGuardar, onGuardar, onCerrar, children, ancho, textoCerrar = "Cancelar" }: Props) {
  const [enviando, setEnviando] = useState(false);
  const [errorApi, setErrorApi] = useState("");

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErrorApi("");
    setEnviando(true);
    try {
      if (await onGuardar()) return onCerrar();
    } catch (err) {
      setErrorApi(mensajeError(err));
    }
    setEnviando(false);
  };

  return (
    <Modal titulo={titulo} onCerrar={onCerrar} ancho={ancho}>
      <form onSubmit={enviar} noValidate className="grid gap-3.5">
        {children}
        {errorApi && <Aviso tipo="error">{errorApi}</Aviso>}
        <div className="pie-ventana mt-2 flex justify-end gap-2.5">
          <Button variante="secundario" onClick={onCerrar}>{textoCerrar}</Button>
          <Button type="submit" disabled={enviando}>{enviando ? "Guardando…" : textoGuardar}</Button>
        </div>
      </form>
    </Modal>
  );
}
