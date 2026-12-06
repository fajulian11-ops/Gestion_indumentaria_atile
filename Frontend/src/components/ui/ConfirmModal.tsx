import { useState } from "react";
import Aviso from "./Aviso";
import Button from "./Button";
import Modal from "./Modal";
import { mensajeError } from "../../utils/format";

type Props = {
  titulo: string;
  filas?: { etiqueta: string; valor: string }[];
  aviso?: string;
  textoConfirmar: string;
  /** La ventana se cierra solo si termina bien; si falla muestra el error del servidor. */
  onConfirmar?: () => void | Promise<void>;
  onCerrar: () => void;
};

export default function ConfirmModal({ titulo, filas = [], aviso, textoConfirmar, onConfirmar, onCerrar }: Props) {
  const [errorApi, setErrorApi] = useState("");
  const [enviando, setEnviando] = useState(false);

  const confirmar = async () => {
    setErrorApi("");
    setEnviando(true);
    try {
      await onConfirmar?.();
      onCerrar();
    } catch (e) {
      setErrorApi(mensajeError(e));
      setEnviando(false);
    }
  };

  return (
    <Modal titulo={titulo} onCerrar={onCerrar}>
      {filas.map((f) => (
        <div key={f.etiqueta} className="flex items-center justify-between gap-3 border-t border-linea py-3 text-sm first:border-t-0">
          <span>{f.etiqueta}</span>
          <b>{f.valor}</b>
        </div>
      ))}
      {aviso && <Aviso className="mt-3.5">{aviso}</Aviso>}
      {errorApi && <Aviso tipo="error" className="mt-3.5">{errorApi}</Aviso>}
      <div className="pie-ventana mt-4.5 flex justify-end gap-2.5">
        <Button variante="secundario" onClick={onCerrar}>Volver</Button>
        <Button onClick={confirmar} disabled={enviando}>{enviando ? "Enviando…" : textoConfirmar}</Button>
      </div>
    </Modal>
  );
}
