// Copia de los datos tal como estaban antes del último cambio hecho desde Ajustes
// (añadir desde un archivo o pasar al índice nuevo). Se guarda en este navegador para poder deshacerlo.
import type { AppData } from '../domain/entities';
import { validarAppData } from '../application/useCases';

const KEY = 'oposicion-app:antes-de-anadir';

/** `que`: qué se hizo después de la copia («la última adición», «el paso al índice nuevo»). */
export interface Copia { fecha: string; data: AppData; que?: string }

export const copiaPrevia = {
  guardar(data: AppData, que = 'la última adición'): void {
    try {
      localStorage.setItem(KEY, JSON.stringify({ fecha: new Date().toISOString(), data, que }));
    } catch { /* sin espacio o sin almacenamiento */ }
  },
  leer(): Copia | null {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const c = JSON.parse(raw) as Copia;
      return validarAppData(c.data) ? c : null;
    } catch {
      return null;
    }
  },
  borrar(): void {
    try { localStorage.removeItem(KEY); } catch { /* nada */ }
  },
};
