-- Envíos a domicilio: cada envío es una venta (con la fecha del envío, que puede ser futura) más la dirección y el costo del envío.

-- CreateEnum
CREATE TYPE "EstadoEnvio" AS ENUM ('PENDIENTE', 'ENTREGADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "Envio" (
    "id" SERIAL NOT NULL,
    "ventaId" INTEGER NOT NULL,
    "direccion" TEXT NOT NULL,
    "costo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "EstadoEnvio" NOT NULL DEFAULT 'PENDIENTE',
    "responsable" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entregadoEn" TIMESTAMP(3),
    "entregadoPor" TEXT,
    "canceladoEn" TIMESTAMP(3),
    "canceladoPor" TEXT,
    "motivoCancelacion" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Envio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Envio_ventaId_key" ON "Envio"("ventaId");

-- AddForeignKey
ALTER TABLE "Envio" ADD CONSTRAINT "Envio_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
