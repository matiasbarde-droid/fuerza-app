import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './app/App';
import { loadBase } from './features/exercises/library';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* HashRouter: funciona en GitHub Pages sin configurar el servidor. */}
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);

// Precarga la base de ejercicios en segundo plano tras el arranque, para que
// la pestaña Ejercicios (y los nombres en Entrenar/Rutinas) aparezcan al instante.
const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1200));
idle(() => void loadBase());
