// Reglas de negocio puras: progreso, atrasos, ritmo de estudio, índice y pasos.
import type { AppData, Estado, Ficha, FichaKind, Paso, Tarea } from './entities';
import { startOfWeek, weeksBetween } from './dates';

export interface Progreso {
  total: number;
  terminado: number;
  en_curso: number;
  sin_empezar: number;
}

export function progresoFichas(fichas: Ficha[]): Progreso {
  const p: Progreso = { total: fichas.length, terminado: 0, en_curso: 0, sin_empezar: 0 };
  for (const f of fichas) p[f.estado as Estado] += 1;
  return p;
}

// ---------- Pasos ----------

/** Estado de un paso; los pasos antiguos solo tienen `hecho`. */
export function estadoPaso(p: Paso): Estado {
  return p.estado ?? (p.hecho ? 'terminado' : 'sin_empezar');
}

export function progresoPasos(f: Ficha): { hechos: number; total: number } {
  return { hechos: f.pasos.filter((p) => estadoPaso(p) === 'terminado').length, total: f.pasos.length };
}

/** Pasos que no están hechos. */
export function pasosPendientes(f: Ficha): number {
  return f.pasos.filter((p) => estadoPaso(p) !== 'terminado').length;
}

export interface PasoConFicha { ficha: Ficha; paso: Paso }

/** Todos los pasos con fecha, con su ficha, ordenados por fecha. */
export function pasosConFecha(data: AppData): PasoConFicha[] {
  const out: PasoConFicha[] = [];
  for (const ficha of data.fichas) for (const paso of ficha.pasos) if (paso.fecha) out.push({ ficha, paso });
  return out.sort((a, b) => a.paso.fecha!.localeCompare(b.paso.fecha!));
}

export function pasosDelDia(pasos: PasoConFicha[], fecha: string): PasoConFicha[] {
  return pasos.filter((x) => x.paso.fecha === fecha);
}

export function pasosDeSemana(pasos: PasoConFicha[], monday: string): PasoConFicha[] {
  return pasos.filter((x) => startOfWeek(x.paso.fecha!) === monday);
}

export function pasosAtrasados(pasos: PasoConFicha[], hoy: string): PasoConFicha[] {
  return pasos.filter((x) => x.paso.fecha! < hoy && estadoPaso(x.paso) !== 'terminado');
}

// ---------- Fichas ----------

export function fichasDe(data: AppData, kind: FichaKind): Ficha[] {
  return data.fichas.filter((f) => f.kind === kind).sort((a, b) => a.orden - b.orden);
}

export function tareasAtrasadas(tareas: Tarea[], hoy: string): Tarea[] {
  return tareas.filter((t) => !t.hecha && t.fecha < hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function tareasDelDia(tareas: Tarea[], fecha: string): Tarea[] {
  return tareas.filter((t) => t.fecha === fecha);
}

export function tareasDeSemana(tareas: Tarea[], monday: string): Tarea[] {
  return tareas.filter((t) => startOfWeek(t.fecha) === monday);
}

export interface Ritmo {
  semanasEstudio: number;
  temasPendientes: number;
  temasTotales: number;
  porSemana: number; // puede ser decimal
  temasSinSemana: number;
}

/** Cuántos temas por semana hacen falta para terminar antes de `finEstudio`. */
export function ritmoEstudio(data: AppData, hoy: string): Ritmo {
  const temas = fichasDe(data, 'tema');
  const pendientes = temas.filter((t) => t.estado !== 'terminado');
  const semanas = hoy <= data.ajustes.finEstudio ? weeksBetween(hoy, data.ajustes.finEstudio).length : 0;
  const conTarea = new Set(data.tareas.filter((t) => t.fichaId).map((t) => t.fichaId));
  return {
    semanasEstudio: semanas,
    temasPendientes: pendientes.length,
    temasTotales: temas.length,
    porSemana: semanas > 0 ? pendientes.length / semanas : pendientes.length,
    temasSinSemana: pendientes.filter((t) => !conTarea.has(t.id)).length,
  };
}

// ---------- Índice de la programación ----------

/** Código del apartado, si tiene. */
const codigoDe = (f: Ficha): string | undefined => (f.kind === 'apartado' && f.codigo?.trim() ? f.codigo.trim() : undefined);

/** Nivel en el índice: 0 sin punto («A», «Introducción»), 1 con uno («B.4»), 2 con dos o más («B.3.1»). */
export function nivelApartado(codigo?: string): 0 | 1 | 2 {
  const puntos = (codigo ?? '').split('.').length - 1;
  return puntos <= 0 ? 0 : puntos === 1 ? 1 : 2;
}

/** Código escrito con palabras («Introducción», «Bibliografía»), no con letras y números. */
const esPalabra = (codigo: string) => /^[\p{L} ]{2,}$/u.test(codigo);

/** Normaliza un código para compararlo: sin mayúsculas ni espacios de más. */
export function normalizarCodigo(codigo: string): string {
  return codigo.trim().replace(/\s+/g, ' ').toLowerCase();
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Posición de la primera parte del código: General, Introducción, A…Z, otras palabras, Conclusión, Bibliografía. */
function rangoInicial(parte: string): number {
  const p = sinTildes(parte.toLowerCase());
  if (p === 'general') return -2;
  if (p === 'introduccion') return -1;
  if (/^[a-z]$/.test(p)) return p.charCodeAt(0) - 96;
  if (/^\d+$/.test(p)) return 30 + Number(p); // índice numérico: 1, 2, 3…
  if (p === 'conclusion') return 101;
  if (p === 'bibliografia') return 102;
  return 100;
}

/** Compara dos códigos en el orden del índice («A» < «A.1» < «A.2» < «B» < «B.3.1» < «Conclusión»). */
export function compararCodigos(a: string, b: string): number {
  const pa = normalizarCodigo(a).split('.');
  const pb = normalizarCodigo(b).split('.');
  const r = rangoInicial(pa[0]) - rangoInicial(pb[0]);
  if (r !== 0) return r;
  for (let i = 1; i < Math.max(pa.length, pb.length); i++) {
    if (pa[i] === undefined) return -1;
    if (pb[i] === undefined) return 1;
    const d = (Number(pa[i]) || 0) - (Number(pb[i]) || 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function etiquetaFicha(f: Ficha): string {
  const codigo = codigoDe(f);
  if (codigo) return codigo;
  const prefix = { tema: 'Tema', caso: 'Caso', apartado: '', unidad: 'Unidad' }[f.kind];
  return prefix ? `${prefix} ${f.numero}` : `${f.numero}.`;
}

/** Nombre completo: «Tema 13 · Título», «B.3.1 Título», «5. Elementos curriculares» o solo la etiqueta si no tiene título. */
export function nombreFicha(f: Ficha): string {
  if (!f.titulo) return etiquetaFicha(f);
  const codigo = codigoDe(f);
  if (codigo) {
    if (/^\d+$/.test(codigo)) return `${codigo}. ${f.titulo}`; // «1. Introducción»
    if (!esPalabra(codigo)) return `${codigo} ${f.titulo}`;
    // «Introducción»: si el título ya empieza por la palabra, no se repite.
    return sinTildes(f.titulo.toLowerCase()).startsWith(sinTildes(codigo.toLowerCase())) ? f.titulo : `${codigo} · ${f.titulo}`;
  }
  return f.kind === 'apartado' ? `${f.numero}. ${f.titulo}` : `${etiquetaFicha(f)} · ${f.titulo}`;
}
