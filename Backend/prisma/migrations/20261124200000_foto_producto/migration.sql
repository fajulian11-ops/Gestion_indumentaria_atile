-- Foto de cada prenda (se sube con un botón desde Productos).
CREATE TABLE "ProductoFoto" (
    "productoId" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "datos" BYTEA NOT NULL,
    "actualizadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductoFoto_pkey" PRIMARY KEY ("productoId")
);

ALTER TABLE "ProductoFoto" ADD CONSTRAINT "ProductoFoto_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
