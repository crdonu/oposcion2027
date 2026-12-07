/* eslint-disable react-refresh/only-export-components */
// Mantiene la copia del contenido en Drive: al abrir la app, tras cada cambio (con
// una pequeña espera) y al salir de ella, siempre que ya haya permiso de Google.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ContentPublisher } from '../../application/ports';
import { contenidoDocumento } from '../../application/contenidoDocumento';
import { today } from '../../domain/dates';
import { useStore } from './AppStore';

const ESTADO_KEY = 'oposicion-app:drive-estado';
const ESPERA_MS = 15_000;

export interface EstadoDrive { ultima?: string; url?: string; error?: string; enCurso?: boolean }

interface DriveSync {
  disponible: boolean;
  estado: EstadoDrive;
  actualizarAhora: () => Promise<void>;
}

const Ctx = createContext<DriveSync | null>(null);

function leerEstado(): EstadoDrive {
  try { return JSON.parse(localStorage.getItem(ESTADO_KEY) ?? '{}') as EstadoDrive; } catch { return {}; }
}

export function DriveSyncProvider({ publisher, children }: { publisher: ContentPublisher; children: ReactNode }) {
  const { data } = useStore();
  const [estado, setEstado] = useState<EstadoDrive>(leerEstado);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimoHtml = useRef('');
  const dataRef = useRef(data);
  dataRef.current = data;

  const publicar = useCallback(async (pedirPermiso: boolean) => {
    if (!publisher.disponible) return;
    if (!pedirPermiso && !publisher.tienePermiso()) return;
    const html = contenidoDocumento(dataRef.current, today());
    const sinFecha = html.replace(/Actualizada el [^.]*\./, '');
    if (!pedirPermiso && sinFecha === ultimoHtml.current) return;
    setEstado((e) => ({ ...e, enCurso: true }));
    const r = await publisher.publicar(html, { pedirPermiso });
    const nuevo: EstadoDrive = r.ok
      ? { ultima: new Date().toISOString(), url: r.url }
      : { ...leerEstado(), error: r.error };
    if (r.ok) ultimoHtml.current = sinFecha;
    try { localStorage.setItem(ESTADO_KEY, JSON.stringify(nuevo)); } catch { /* nada */ }
    setEstado(nuevo);
  }, [publisher]);

  // Al abrir la app.
  useEffect(() => { void publicar(false); }, [publicar]);

  // Tras cada cambio, con una espera para no subir a cada letra.
  useEffect(() => {
    if (!publisher.tienePermiso()) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; void publicar(false); }, ESPERA_MS);
  }, [data, publicar, publisher]);

  // Al salir de la app o cambiar de ventana, sube lo pendiente.
  useEffect(() => {
    const salir = () => {
      if (document.visibilityState === 'hidden' && timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        void publicar(false);
      }
    };
    document.addEventListener('visibilitychange', salir);
    return () => document.removeEventListener('visibilitychange', salir);
  }, [publicar]);

  const actualizarAhora = useCallback(() => publicar(true), [publicar]);

  return <Ctx.Provider value={{ disponible: publisher.disponible, estado, actualizarAhora }}>{children}</Ctx.Provider>;
}

export function useDriveSync(): DriveSync {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDriveSync fuera de DriveSyncProvider');
  return c;
}
