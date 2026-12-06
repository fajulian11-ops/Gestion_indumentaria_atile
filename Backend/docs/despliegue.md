# Despliegue en un servidor

El back sirve el front compilado (carpeta `client/`) y la API en `/api`, todo en el mismo origen.
Delante va Nginx (y opcionalmente Cloudflare) con HTTPS. La app escucha solo en `127.0.0.1:3000`.

## 1. Preparar
```bash
# Front
cd frontend && npm ci && npm run build          # genera dist/
# Back
cd backend && npm ci && npm run build
rm -rf client && cp -r ../frontend/dist client   # el back sirve esta carpeta
cp .env.example .env && chmod 600 .env           # completar (ver abajo)
npx prisma migrate deploy                        # o, desde pgAdmin, el script actualizacion_usuarios.sql
npm run seed                                     # solo la primera vez (listas, personas y configuración)
npm run crear-usuario -- maria                   # una vez por persona
npm run crear-usuario -- lucia
```

## 2. Variables de entorno (`backend/.env`)
| Variable | Valor en producción |
|---|---|
| `NODE_ENV` | `production` (activa cookie `__Host-` con Secure, HSTS y desactiva CORS) |
| `DATABASE_URL` | Usuario propio de la app, **no** `postgres`, con contraseña larga. Host `localhost` |
| `JWT_SECRET` | 48 bytes al azar: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Si se filtra, cambiarlo (cierra todas las sesiones) |
| `FRONT_URL` | La dirección pública exacta, con https y sin barra final: `https://gestion.tunegocio.com` |
| `PORT` | `3000` |
| `TRUST_PROXY` | `loopback` si Nginx corre en el mismo equipo (ver "IP real") |

Si falta `DATABASE_URL`, `JWT_SECRET` o `FRONT_URL`, la app no arranca y lo dice.

## 3. Nginx con HTTPS
```nginx
server {
  listen 80;
  server_name gestion.tunegocio.com;
  return 301 https://$host$request_uri;
}
server {
  listen 443 ssl http2;
  server_name gestion.tunegocio.com;
  ssl_certificate     /etc/letsencrypt/live/gestion.tunegocio.com/fullchain.pem;   # certbot --nginx
  ssl_certificate_key /etc/letsencrypt/live/gestion.tunegocio.com/privkey.pem;
  client_max_body_size 6m;   # fotos de hasta 4 MB

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

### IP real (para el límite de intentos de login)
- **Solo Nginx:** `TRUST_PROXY=loopback`. Express toma la IP que agrega Nginx.
- **Cloudflare → Nginx:** en Nginx, `real_ip_header CF-Connecting-IP;` y un `set_real_ip_from` por cada rango de
  https://www.cloudflare.com/ips/ (así `$remote_addr` es el cliente), y dejar `TRUST_PROXY=loopback`.
  En Cloudflare: SSL/TLS en modo **Full (strict)**.
- Nunca poner `TRUST_PROXY=true` si la app queda expuesta sin proxy: cualquiera podría inventar su IP.

## 4. Firewall
```bash
ufw default deny incoming
ufw allow OpenSSH          # idealmente solo con clave, sin contraseña ni root
ufw allow 80,443/tcp
ufw enable
```
Los puertos 3000 (app) y 5432 (PostgreSQL) **no** se abren. Con Cloudflare, se puede limitar 80/443 a sus rangos.

## 5. Base de datos no expuesta
- `postgresql.conf`: `listen_addresses = 'localhost'`.
- `pg_hba.conf`: solo `host  gestion  gestion_app  127.0.0.1/32  scram-sha-256`.
- Usuario de la app dueño solo de su base:
  `CREATE ROLE gestion_app LOGIN PASSWORD '…'; CREATE DATABASE gestion OWNER gestion_app;`
- pgAdmin se usa por túnel SSH (`ssh -L 5432:localhost:5432 servidor`), nunca abriendo el puerto.

## 6. Mantenerla corriendo (systemd)
```ini
# /etc/systemd/system/gestion.service
[Service]
WorkingDirectory=/srv/gestion/backend
EnvironmentFile=/srv/gestion/backend/.env
ExecStart=/usr/bin/node dist/main.js
User=gestion
Restart=always
NoNewPrivileges=true
[Install]
WantedBy=multi-user.target
```
`systemctl enable --now gestion` · logs: `journalctl -u gestion -f` (los errores internos quedan acá, no se muestran al usuario).

## 7. Backups
- Diario con `pg_dump -Fc gestion > /backups/gestion-$(date +%F).dump` (cron), guardando 30 días.
- Copia **fuera del servidor** (otro proveedor o un disco), cifrada.
- Probar restaurar una vez por mes: `pg_restore -d gestion_prueba archivo.dump`.
- Guardar aparte, en un lugar seguro, una copia del `.env`.

## 8. Checklist
- [ ] HTTPS funcionando y http redirige a https (HSTS ya lo pone la app).
- [ ] `NODE_ENV=production`, `FRONT_URL` con https exacto, `JWT_SECRET` nuevo y largo, `.env` con permisos 600.
- [ ] `TRUST_PROXY` según el esquema de proxies; probar que 6 logins fallidos seguidos bloquean.
- [ ] Firewall: solo 22, 80 y 443. PostgreSQL en localhost y con usuario propio.
- [ ] Usuarios creados con `crear-usuario`; contraseñas guardadas en el gestor de contraseñas de cada una.
- [ ] Backups automáticos fuera del servidor y una restauración probada.
- [ ] Actualizaciones del sistema operativo automáticas (`unattended-upgrades`).
- [ ] Para cambiar una contraseña: `npm run crear-usuario -- <usuario> --reset` (cierra sus sesiones).
