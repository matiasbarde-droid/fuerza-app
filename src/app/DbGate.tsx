/**
 * Comprueba al arrancar que la base de datos local (IndexedDB) abre.
 *
 * Si falla o tarda demasiado (almacenamiento bloqueado o dañado, otra pestaña
 * ocupándolo, sin espacio…), en lugar de dejar pantallas vacías muestra qué
 * pasa, datos para diagnosticarlo y opciones para reintentar o reparar.
 * La biblioteca de ejercicios sigue usable porque no depende de la base.
 */
import { Component, useEffect, useState, type ReactNode } from 'react';
import Dexie from 'dexie';
import { db, dbBlocked } from '../db/db';

const TIMEOUT_MS = 6000;

type Status = { state: 'opening' } | { state: 'ok' } | { state: 'problem'; reason: string };

export function useDbStatus(): Status {
  const [status, setStatus] = useState<Status>({ state: 'opening' });
  useEffect(() => {
    let settled = false;
    // Solo para probar esta pantalla en desarrollo: ?simular-fallo-db
    if (import.meta.env.DEV && location.search.includes('simular-fallo-db')) {
      setStatus({ state: 'problem', reason: 'Simulación de fallo (solo en desarrollo).' });
      return;
    }
    const timer = setTimeout(() => {
      if (settled) return;
      setStatus({
        state: 'problem',
        reason: dbBlocked
          ? 'La base de datos está ocupada por otra pestaña o ventana de la app.'
          : `El almacenamiento no respondió en ${TIMEOUT_MS / 1000} segundos.`,
      });
    }, TIMEOUT_MS);
    db.open()
      .then(() => {
        settled = true;
        setStatus({ state: 'ok' });
      })
      .catch((e: unknown) => {
        settled = true;
        const err = e as { name?: string; message?: string; inner?: { name?: string; message?: string } };
        const inner = err.inner ? ` (${err.inner.name}: ${err.inner.message})` : '';
        setStatus({ state: 'problem', reason: `${err.name ?? 'Error'}: ${err.message ?? String(e)}${inner}` });
      });
    return () => clearTimeout(timer);
  }, []);
  return status;
}

/** Pantalla de diagnóstico cuando el almacenamiento local no funciona. */
export function DbProblem({ reason, onContinue }: { reason: string; onContinue: () => void }) {
  const [info, setInfo] = useState<string[]>([]);
  const [repairing, setRepairing] = useState(false);

  useEffect(() => {
    (async () => {
      const lines = [
        `Navegador: ${navigator.userAgent}`,
        `IndexedDB disponible: ${typeof indexedDB !== 'undefined' ? 'sí' : 'no'}`,
        `Contexto seguro (HTTPS): ${window.isSecureContext ? 'sí' : 'no'}`,
        `Cookies/datos de sitio permitidos: ${navigator.cookieEnabled ? 'sí' : 'no'}`,
      ];
      try {
        const est = await navigator.storage?.estimate?.();
        if (est) lines.push(`Espacio usado/cuota: ${mb(est.usage)} / ${mb(est.quota)}`);
      } catch {
        /* no disponible */
      }
      setInfo(lines);
    })();
  }, []);

  async function repair() {
    if (!confirm('Esto borra los datos de la app EN ESTE TELÉFONO (rutinas, historial…) y la reinicia. Si tienes un respaldo, podrás importarlo después. ¿Continuar?'))
      return;
    setRepairing(true);
    try {
      db.close();
      await Promise.race([Dexie.delete('fuerza'), new Promise((r) => setTimeout(r, 5000))]);
    } finally {
      location.reload();
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-bg p-5">
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-2xl font-bold">No se pudo abrir el almacenamiento</h1>
        <p className="text-muted">
          La app guarda tus rutinas e historial en el almacenamiento del navegador, y ahora mismo no está respondiendo.
        </p>
        <p className="rounded-xl bg-danger/15 p-3 text-sm text-danger">{reason}</p>

        <div className="rounded-2xl bg-surface p-4 text-sm">
          <p className="mb-2 font-semibold">Prueba en este orden:</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-muted">
            <li>Cierra las demás pestañas de esta app (en Chrome y la app instalada) y pulsa Reintentar.</li>
            <li>Cierra Chrome por completo (desde Recientes) y vuelve a abrir la app.</li>
            <li>No uses el modo incógnito. En Chrome → Configuración → Configuración de sitios → Cookies y datos de sitios: permite que los sitios guarden datos.</li>
            <li>Comprueba que el teléfono tenga espacio libre.</li>
            <li>Si nada funciona, usa "Reparar almacenamiento".</li>
          </ol>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => location.reload()} className="h-12 rounded-xl bg-accent font-semibold text-accent-ink">
            Reintentar
          </button>
          <button onClick={repair} disabled={repairing} className="h-12 rounded-xl bg-danger/15 font-semibold text-danger disabled:opacity-40">
            {repairing ? 'Reparando…' : 'Reparar almacenamiento'}
          </button>
        </div>
        <button onClick={onContinue} className="h-12 w-full rounded-xl bg-surface-2 font-semibold">
          Ver solo la biblioteca de ejercicios
        </button>

        <details className="rounded-2xl bg-surface p-4 text-xs text-muted">
          <summary className="cursor-pointer text-sm font-semibold text-text">Datos para diagnóstico</summary>
          <ul className="mt-2 space-y-1 break-all">
            {info.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="mt-2">Si el problema sigue, haz una captura de esta sección.</p>
        </details>
      </div>
    </div>
  );
}

const mb = (b?: number) => (b == null ? '?' : `${(b / 1024 / 1024).toFixed(0)} MB`);

/**
 * Si una pantalla falla con un error inesperado, muestra el mensaje en vez
 * de dejar la app en blanco.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="space-y-4 p-5">
        <h1 className="text-xl font-bold">Algo salió mal</h1>
        <p className="rounded-xl bg-danger/15 p-3 text-sm break-all text-danger">
          {this.state.error.name}: {this.state.error.message}
        </p>
        <button onClick={() => location.reload()} className="h-12 w-full rounded-xl bg-accent font-semibold text-accent-ink">
          Recargar la app
        </button>
      </div>
    );
  }
}
