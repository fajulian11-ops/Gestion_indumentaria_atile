-- Quién cambió el precio de cada prenda por última vez, y cuándo.
ALTER TABLE "Producto" ADD COLUMN "precioCambiadoPor" TEXT,
ADD COLUMN "precioCambiadoEn" TIMESTAMP(3);

-- Se completa con el último cambio de precio que ya está en el historial («<nombre de la prenda>: $ antes → $ después»).
UPDATE "Producto" p
SET "precioCambiadoPor" = r."responsable", "precioCambiadoEn" = r."creadoEn"
FROM (
  SELECT DISTINCT ON (p2."id") p2."id" AS "productoId", r2."responsable", r2."creadoEn"
  FROM "Producto" p2
  JOIN "Registro" r2 ON r2."tipo" = 'Precio' AND left(r2."detalle", length(p2."nombre") + 2) = p2."nombre" || ': '
  ORDER BY p2."id", r2."creadoEn" DESC, r2."id" DESC
) r
WHERE p."id" = r."productoId";
