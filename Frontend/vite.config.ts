import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// En desarrollo, /api se redirige al back (puerto 3000): así el navegador ve un solo origen
// y la cookie de sesión (SameSite=Strict) funciona igual que en producción.
const API = "http://localhost:3000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: { "/api": { target: API, changeOrigin: false } } },
  preview: { proxy: { "/api": { target: API, changeOrigin: false } } },
});
