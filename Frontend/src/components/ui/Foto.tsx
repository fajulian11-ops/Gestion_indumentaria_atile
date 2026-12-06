import { useState } from "react";
import PhotoPlaceholder from "./PhotoPlaceholder";
import { urlApi } from "../../services/http";

type Props = { src: string | null | undefined; alt?: string; className?: string };

/** Foto de una prenda; si todavía no tiene (o no se puede cargar) muestra el cuadro «Foto». */
export default function Foto({ src, alt = "", className = "" }: Props) {
  const [fallo, setFallo] = useState<string | null>(null);
  if (!src || fallo === src) return <PhotoPlaceholder className={className} />;
  return <img src={urlApi(src)} alt={alt} loading="lazy" onError={() => setFallo(src)} className={`rounded-xl bg-[#eee7e0] object-cover ${className}`} />;
}
