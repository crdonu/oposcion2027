// Añadir desde un archivo: suma contenido a los datos sin borrar ni cambiar nada.
// Formato del archivo (JSON), todo opcional salvo "tipo" (más detalle en docs/formato-anadir.md):
// {
//   "tipo": "oposicion-anadir",
//   "fichas": [ { "kind": "apartado", "codigo": "3.3.1", "titulo": "…",      (o "numero": 5)
//                 "pasos": ["…", { "texto": "…", "origenes": ["preparador"], "referencia": "…", "cita": "…",
//                                  "notas": "…", "fecha": "2026-12-15", "estado": "sin_empezar", "porComprobar": true }],
//                 "notas": ["…"], "enlaces": [{ "titulo": "…", "url": "https://…" }] } ],
//   "tareas": [ { "titulo": "…", "fecha": "2026-11-30", "tipo": "programacion",
//                 "ficha": { "kind": "apartado", "codigo": "3.3.1" } } ],
//   "requisitos": [ { "grupo": "contenido", "texto": "…" } ]
// }
import {
  ESTADOS, ESTADO_LABEL, ESTADO_PASO_LABEL, ORIGENES, ORIGEN_LABEL,
  type AppData, type CamposPaso, type Estado, type Ficha, type FichaKind, type OrigenPaso, type RequisitoGrupo, type TareaTipo,
} from '../domain/entities';
import { nombreFicha, normalizarCodigo } from '../domain/rules';
import * as uc from './useCases';

export const TIPO_ARCHIVO = 'oposicion-anadir';

const KINDS: FichaKind[] = ['tema', 'caso', 'apartado', 'unidad'];
const TIPOS: TareaTipo[] = ['tema', 'caso', 'programacion', 'importante', 'otro'];
const KIND_A_TIPO: Record<FichaKind, TareaTipo> = { tema: 'tema', caso: 'caso', apartado: 'programacion', unidad: 'programacion' };

/** Una ficha se identifica por su código (solo apartados) o por su número. */
interface RefFicha { kind: FichaKind; numero?: number; codigo?: string }
interface PasoAdicion extends CamposPaso { texto: string }
interface FichaAdicion extends RefFicha {
  titulo?: string;
  pasos: PasoAdicion[];
  notas: string[];
  enlaces: Array<{ titulo: string; url: string }>;
}
interface TareaAdicion { titulo: string; fecha: string; tipo?: TareaTipo; ficha?: RefFicha }
interface RequisitoAdicion { grupo: RequisitoGrupo; texto: string }

export interface Adicion {
  fichas: FichaAdicion[];
  tareas: TareaAdicion[];
  requisitos: RequisitoAdicion[];
  /** Valores del archivo que no valen y se ignoran. */
  avisos: string[];
}

export interface LineaPlan { donde: string; que: string; kind?: FichaKind | 'plan' | 'req' }
export interface PlanAdicion {
  lineas: LineaPlan[];
  repetidos: number;
  avisos: string[];
  total: number;
}

// ---------- Lectura y validación ----------

const str = (x: unknown): string | null => (typeof x === 'string' && x.trim() ? x.trim() : null);
const strList = (x: unknown): string[] => (Array.isArray(x) ? x.map(str).filter((s): s is string => s !== null) : []);
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (s: string) => FECHA.test(s) && !Number.isNaN(new Date(`${s}T00:00:00`).getTime());

function refFicha(x: unknown): RefFicha | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const kind = o.kind as FichaKind;
  if (!KINDS.includes(kind)) return null;
  const codigo = kind === 'apartado' ? str(o.codigo) : null;
  if (codigo) return { kind, codigo };
  const numero = Number(o.numero);
  return Number.isInteger(numero) && numero >= 0 && o.numero !== undefined && o.numero !== null ? { kind, numero } : null;
}

const textoRef = (r: RefFicha) => (r.codigo ? `el apartado ${r.codigo}` : `${FICHA_NOMBRE[r.kind]} ${r.numero}`);

function normalizaUrl(u: string): string {
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

function leerOrigen(x: unknown): OrigenPaso | null {
  const s = typeof x === 'string' ? sinTildes(x) : '';
  return ORIGENES.find((o) => o === s || sinTildes(ORIGEN_LABEL[o]) === s) ?? null;
}

function leerEstado(x: unknown): Estado | null {
  const s = typeof x === 'string' ? sinTildes(x) : '';
  return ESTADOS.find((e) => e === s || sinTildes(ESTADO_LABEL[e]) === s || sinTildes(ESTADO_PASO_LABEL[e]) === s) ?? null;
}

/** Un paso del archivo: un texto o un objeto con campos. Lo que no vale se ignora con un aviso. */
function leerPaso(x: unknown, avisos: string[]): PasoAdicion | null {
  const solo = str(x);
  if (solo) return { texto: solo };
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const texto = str(o.texto);
  if (!texto) { avisos.push('Hay un paso sin "texto": se ignora.'); return null; }
  const p: PasoAdicion = { texto };
  const corto = texto.length > 40 ? `${texto.slice(0, 39)}…` : texto;

  if (o.origenes !== undefined) {
    const lista = Array.isArray(o.origenes) ? o.origenes : [o.origenes];
    const origenes: OrigenPaso[] = [];
    for (const v of lista) {
      const origen = leerOrigen(v);
      if (origen) { if (!origenes.includes(origen)) origenes.push(origen); } else avisos.push(`Paso «${corto}»: «${String(v)}» no es un origen conocido, se ignora.`);
    }
    if (origenes.length) p.origenes = origenes;
  }
  for (const k of ['referencia', 'cita', 'notas'] as const) {
    const v = str(o[k]);
    if (v) p[k] = v;
  }
  if (o.fecha !== undefined && o.fecha !== null && o.fecha !== '') {
    const f = str(o.fecha);
    if (f && fechaValida(f)) p.fecha = f;
    else avisos.push(`Paso «${corto}»: la fecha «${String(o.fecha)}» no tiene el formato AAAA-MM-DD, se ignora.`);
  }
  if (o.estado !== undefined) {
    const e = leerEstado(o.estado);
    if (e) p.estado = e;
    else avisos.push(`Paso «${corto}»: el estado «${String(o.estado)}» no se conoce, se deja como pendiente.`);
  }
  if (o.porComprobar === true) p.porComprobar = true;
  return p;
}

/** Convierte el contenido del archivo en una Adicion, o devuelve un error legible. */
export function leerAdicion(raw: unknown): { ok: true; adicion: Adicion } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'El archivo no tiene el formato para añadir.' };
  const o = raw as Record<string, unknown>;
  if (o.tipo !== TIPO_ARCHIVO) {
    if (uc.validarAppData(raw)) return { ok: false, error: 'Este archivo es una copia completa. Para cargarlo usa «Restaurar copia completa».' };
    return { ok: false, error: 'El archivo no tiene el formato para añadir (falta "tipo": "oposicion-anadir").' };
  }
  const avisos: string[] = [];
  const fichas: FichaAdicion[] = [];
  for (const f of Array.isArray(o.fichas) ? o.fichas : []) {
    const ref = refFicha(f);
    if (!ref) { avisos.push('Hay una ficha sin "kind" válido o sin "codigo" ni "numero": se ignora.'); continue; }
    const r = f as Record<string, unknown>;
    const enlaces = (Array.isArray(r.enlaces) ? r.enlaces : [])
      .map((e) => (e && typeof e === 'object' ? e as Record<string, unknown> : {}))
      .map((e) => ({ url: str(e.url), titulo: str(e.titulo) }))
      .filter((e): e is { url: string; titulo: string | null } => e.url !== null)
      .map((e) => ({ url: normalizaUrl(e.url), titulo: e.titulo ?? e.url }));
    const pasos = (Array.isArray(r.pasos) ? r.pasos : []).map((p) => leerPaso(p, avisos)).filter((p): p is PasoAdicion => p !== null);
    fichas.push({ ...ref, titulo: str(r.titulo) ?? undefined, pasos, notas: strList(r.notas), enlaces });
  }
  const tareas: TareaAdicion[] = [];
  for (const t of Array.isArray(o.tareas) ? o.tareas : []) {
    if (!t || typeof t !== 'object') continue;
    const r = t as Record<string, unknown>;
    const titulo = str(r.titulo);
    const fecha = str(r.fecha);
    if (!titulo || !fecha || !fechaValida(fecha)) continue;
    const tipo = TIPOS.includes(r.tipo as TareaTipo) ? (r.tipo as TareaTipo) : undefined;
    tareas.push({ titulo, fecha, tipo, ficha: refFicha(r.ficha) ?? undefined });
  }
  const requisitos: RequisitoAdicion[] = [];
  for (const q of Array.isArray(o.requisitos) ? o.requisitos : []) {
    if (!q || typeof q !== 'object') continue;
    const r = q as Record<string, unknown>;
    const texto = str(r.texto);
    if (texto && (r.grupo === 'contenido' || r.grupo === 'formato')) requisitos.push({ grupo: r.grupo, texto });
  }
  return { ok: true, adicion: { fichas, tareas, requisitos, avisos } };
}

// ---------- Plan (vista previa) y aplicación ----------

const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
function buscar(d: AppData, r: RefFicha): Ficha | undefined {
  if (r.codigo) {
    const c = normalizarCodigo(r.codigo);
    return d.fichas.find((f) => f.kind === r.kind && f.codigo !== undefined && normalizarCodigo(f.codigo) === c);
  }
  return d.fichas.find((f) => f.kind === r.kind && f.numero === r.numero);
}
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Aplica la adición sobre una copia de los datos y cuenta qué se añade, qué ya estaba y qué no encaja.
 * La vista previa y la aplicación hacen exactamente lo mismo.
 */
function recorrer(d: AppData, a: Adicion): { data: AppData; plan: PlanAdicion } {
  let data = d;
  const lineas: LineaPlan[] = [];
  const avisos: string[] = [...a.avisos];
  let repetidos = 0;
  let total = 0;

  for (const fa of a.fichas) {
    let f = buscar(data, fa);
    let nueva = false;
    if (!f && fa.codigo && fa.titulo) {
      const r = uc.insertarApartado(data, fa.codigo, fa.titulo);
      data = r.data;
      f = data.fichas.find((x) => x.id === r.id)!;
      nueva = true;
      total += 1;
    }
    if (!f) {
      avisos.push(fa.codigo ? `No existe el apartado ${fa.codigo} y el archivo no trae su título: se ignora.` : `No existe ${textoRef(fa)}: se ignora.`);
      continue;
    }
    const ficha = f;
    const pasos = fa.pasos.filter((p, i, arr) => !ficha.pasos.some((x) => igual(x.texto, p.texto)) && arr.findIndex((y) => igual(y.texto, p.texto)) === i);
    const notas = fa.notas.filter((n, i, arr) => !ficha.notas.some((x) => igual(x.texto, n)) && arr.findIndex((y) => igual(y, n)) === i);
    const enlaces = fa.enlaces.filter((e, i, arr) => !ficha.enlaces.some((x) => x.url === e.url) && arr.findIndex((y) => y.url === e.url) === i);
    repetidos += fa.pasos.length + fa.notas.length + fa.enlaces.length - pasos.length - notas.length - enlaces.length;
    const conFecha = pasos.filter((p) => p.fecha).length;
    const partes = [
      nueva ? 'Apartado nuevo' : '',
      pasos.length ? `${plural(pasos.length, 'paso nuevo', 'pasos nuevos')}${conFecha ? ` (${conFecha} con fecha)` : ''}` : '',
      notas.length ? plural(notas.length, 'nota nueva', 'notas nuevas') : '',
      enlaces.length ? plural(enlaces.length, 'enlace nuevo', 'enlaces nuevos') : '',
    ].filter(Boolean);
    if (!partes.length) continue;
    total += pasos.length + notas.length + enlaces.length;
    lineas.push({ donde: nombreFicha(f), que: partes.join(' · '), kind: f.kind });
    const id = f.id;
    for (const { texto, ...campos } of pasos) data = uc.anadirPaso(data, id, texto, campos);
    for (const n of notas) data = uc.anadirNota(data, id, n);
    for (const e of enlaces) data = uc.anadirEnlace(data, id, e.titulo, e.url);
  }

  const tareasNuevas: string[] = [];
  for (const ta of a.tareas) {
    const f = ta.ficha ? buscar(data, ta.ficha) : undefined;
    if (ta.ficha && !f) avisos.push(`La tarea «${ta.titulo}» menciona ${textoRef(ta.ficha)}, que no existe: se añade sin relacionar.`);
    if (data.tareas.some((t) => t.fecha === ta.fecha && igual(t.titulo, ta.titulo))) { repetidos += 1; continue; }
    total += 1;
    tareasNuevas.push(`${ta.titulo} (${ta.fecha.split('-').reverse().slice(0, 2).join('/')})`);
    data = uc.crearTarea(data, { titulo: ta.titulo, fecha: ta.fecha, hecha: false, tipo: ta.tipo ?? (f ? KIND_A_TIPO[f.kind] : 'otro'), fichaId: f?.id });
  }
  if (tareasNuevas.length) lineas.push({ donde: 'Planificación', que: `${plural(tareasNuevas.length, 'tarea', 'tareas')}: ${tareasNuevas.join('; ')}`, kind: 'plan' });

  for (const grupo of ['contenido', 'formato'] as const) {
    const nuevos = a.requisitos.filter((r) => r.grupo === grupo)
      .filter((r, i, arr) => !data.requisitos.some((x) => x.grupo === grupo && igual(x.texto, r.texto)) && arr.findIndex((y) => igual(y.texto, r.texto)) === i);
    repetidos += a.requisitos.filter((r) => r.grupo === grupo).length - nuevos.length;
    if (!nuevos.length) continue;
    total += nuevos.length;
    lineas.push({ donde: `Requisitos de ${grupo}`, que: plural(nuevos.length, 'requisito nuevo', 'requisitos nuevos'), kind: 'req' });
    for (const r of nuevos) data = uc.anadirRequisito(data, grupo, r.texto);
  }

  return { data, plan: { lineas, repetidos, avisos, total } };
}

const FICHA_NOMBRE: Record<FichaKind, string> = { tema: 'el tema', caso: 'el caso', apartado: 'el apartado', unidad: 'la unidad' };

export function planAdicion(d: AppData, a: Adicion): PlanAdicion {
  return recorrer(d, a).plan;
}

export function aplicarAdicion(d: AppData, a: Adicion): AppData {
  return recorrer(d, a).data;
}
