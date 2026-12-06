import { AppRouter } from "./routes/AppRouter";
import { SesionProvider } from "./store/Sesion";

// La sesión envuelve todo; los datos y la venta en curso se cargan recién con sesión (ver RequiereSesion).
export default function App() {
  return (
    <SesionProvider>
      <AppRouter />
    </SesionProvider>
  );
}
