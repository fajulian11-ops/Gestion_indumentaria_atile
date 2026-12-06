# Gestión de indumentaria (frontend)

React + Vite + Tailwind + TypeScript. Sistema interno para dos personas: compras mayoristas, lotes, stock por talle y color,
ventas, devoluciones, cambios y ganancia por lote.

## Cómo correrlo
```
npm install
npm run dev
```

## Estado actual: preparado para el back
- **No hay reglas de negocio en el front.** Stock, lotes, costos, reparto de gastos y ganancia los calculará el servidor.
  El front solo envía datos de entrada y muestra lo que devuelve la API. Los cálculos que hace son provisionales y están rotulados así.
- `src/services/` es la única capa que habla con el servidor (`api.ts` tiene un método por endpoint).
- `src/store/DatosContext.tsx` guarda lo que informa la API; cada acción envía la operación y vuelve a pedir los datos.
- **Modo demostración** (`.env`: `VITE_USE_MOCKS=true`): se leen datos de ejemplo de `src/mocks/` y las operaciones no se guardan.
  Con el back listo: `VITE_USE_MOCKS=false` (o sin `.env`). La API se usa en `/api` del mismo origen.
- **Con cuentas.** Cada persona entra con su usuario y todo lo que hace queda registrado a su nombre (no se pregunta quién la realiza). Su nombre se cambia en Configuración, que se abre tocando su foto en el menú.

## Con el back
El back está en `gestion-indumentaria-api` (NestJS + Prisma + PostgreSQL). Para usarlo en desarrollo: levantar el back en el puerto 3000 y correr `npm run dev`; Vite redirige `/api` al back, así la cookie de sesión funciona. Sin sesión, todo lleva a `/login`. En modo demostración (`VITE_USE_MOCKS=true`) no hay login.

## Documentos del back
- `docs/api-contract.md`: endpoints, cuerpos, respuestas y reglas de negocio.
- `docs/schema.prisma`: modelo de datos propuesto (NestJS + Prisma + PostgreSQL).
- `src/mocks/*.json`: ejemplo exacto de lo que debe devolver cada endpoint.
