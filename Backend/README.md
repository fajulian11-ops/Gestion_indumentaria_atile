# Gestión de indumentaria · API

NestJS + Prisma 7 + PostgreSQL. Es la fuente de verdad del sistema: stock, lotes, costos, reparto de gastos,
recaudación y ganancia por lote se calculan acá, nunca en el front. El contrato está en `docs/api-contract.md`.

## Puesta en marcha
Requisitos: Node 20 o superior y PostgreSQL.

```bash
cp .env.example .env          # completar DATABASE_URL y JWT_SECRET (ver los comentarios del archivo)
npm install                   # también genera el cliente de Prisma
npx prisma migrate deploy     # aplica las migraciones de prisma/migrations
npm run seed                  # listas, las dos personas y la configuración
npm run seed -- --demo        # opcional: compras, ventas y una devolución de ejemplo
npm run build
npm run crear-usuario -- maria    # pide la contraseña (12+ caracteres) y a qué persona corresponde
npm run crear-usuario -- lucia
npm run start:dev             # http://localhost:3000/api
```
En el front no hace falta configurar nada: `npm run dev` redirige `/api` a este servidor.

## Usuarios y sesión
- Toda la API exige sesión salvo `POST /api/auth/login` y `/logout`. La sesión es una cookie HttpOnly (12 h).
- `npm run crear-usuario -- <usuario>` crea un usuario y pide la contraseña sin mostrarla (nunca va en la línea de comandos).
  `npm run crear-usuario -- <usuario> --reset` la cambia y cierra todas las sesiones abiertas de ese usuario.
  Requiere haber corrido `npm run build` (en desarrollo: `npm run crear-usuario:dev -- <usuario>`).
- El responsable de cada operación es la persona logueada: el cliente no lo manda.

## Cómo está organizado
```
prisma/schema.prisma      modelo de datos
src/dominio/              cálculos puros y probados: reparto de gastos, lote más antiguo, ganancia por lote y por período
src/auth/                 login, sesión (JWT en cookie), guards de sesión y de origen, límites de intentos
src/scripts/              crear-usuario
src/comun/                bloqueo de operaciones, responsable, historial, movimientos de stock
src/<módulo>/             un módulo por pantalla: productos, compras, lotes, ventas, devoluciones, listas, configuración…
test/flujo.spec.ts        recorridos completos contra PostgreSQL real
test/contrato.spec.ts     compara cada respuesta con los ejemplos del front
test/seguridad.spec.ts    sesión obligatoria, login, cookie, CSRF, límites y responsable de la sesión
```

## Reglas que conviene recordar
- Cada operación comercial es una transacción y corre de a una (bloqueo `pg_advisory_xact_lock`).
- El responsable sale de la sesión (cada usuario corresponde a una de las dos personas de Configuración).
- Una venta toma las unidades del lote más antiguo con stock; la ganancia de un lote es `max(0, recaudado − inversión)`.
- Comprar, vender, devolver, cambiar, ajustar y anular dejan movimiento de stock e historial.

## Pruebas
```bash
npm run test:unit    # cálculos del dominio (sin base de datos)
npm test             # todo; las pruebas crean la base `gestion_test` en el PostgreSQL local
```
Las pruebas usan `postgresql://postgres:postgres@localhost:5432` (se puede cambiar con `TEST_ADMIN_URL` y `TEST_DB_URL`).
Arman las tablas leyendo `prisma/schema.prisma` (`test/helpers/ddl.ts`), así que no dependen de las migraciones.
