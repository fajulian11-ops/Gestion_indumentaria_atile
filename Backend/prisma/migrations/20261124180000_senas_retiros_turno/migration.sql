-- Señas y pagos parciales, retiros en el local, nombre de la clienta y turno de cada venta.

-- AlterTable
ALTER TABLE "Venta" ADD COLUMN     "clienta" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "entregadaEn" TIMESTAMP(3),
ADD COLUMN     "retiroPendiente" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "turno" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "VentaPago" (
    "id" SERIAL NOT NULL,
    "ventaId" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "monto" DECIMAL(12,2) NOT NULL,
    "medioPago" TEXT NOT NULL,
    "concepto" TEXT NOT NULL,
    "responsable" TEXT NOT NULL,

    CONSTRAINT "VentaPago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VentaPago_ventaId_idx" ON "VentaPago"("ventaId");

-- AddForeignKey
ALTER TABLE "VentaPago" ADD CONSTRAINT "VentaPago_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Las ventas que ya existen se cobraron completas: se les carga un pago por el total, con su medio y su fecha.
INSERT INTO "VentaPago" ("ventaId", "fecha", "monto", "medioPago", "concepto", "responsable")
SELECT v."id", v."fecha",
       COALESCE((SELECT SUM(i."cantidad" * i."precioUnitario") FROM "VentaItem" i WHERE i."ventaId" = v."id"), 0) - v."descuento",
       v."medioPago", 'Pago', v."responsable"
FROM "Venta" v;
