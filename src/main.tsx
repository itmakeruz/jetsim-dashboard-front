import { restoreSession } from "./security/browser";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

// Токен доступа живёт только в памяти: после обновления страницы его нужно восстановить по cookie обновления,
// иначе ProtectedRoute не видит токена и выходит из аккаунта (а выход ещё и аннулирует сессию на сервере).
void restoreSession().then(() => {
  createRoot(rootElement).render(<App />);
});
