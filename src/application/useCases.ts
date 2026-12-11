// Casos de uso: transformaciones puras de AppData. No saben nada de React ni del almacenamiento.
import type {
  AppData, Ajustes, CamposPaso, DocumentoConsulta, Enlace, Estado, Ficha, FichaKind, Nota, PaginaNormativa, Paso, Requisito,
  RequisitoGrupo, SeccionConvocatoria, Tarea,
} from '../domain/entities';
import { compararCodigos } from '../domain/rules';
import { newId } from './ids';

type Patch<T> = Partial<Omit<T, 'id'>>;

const mapFicha = (d: AppData, id: string, fn: (f: Ficha) => Ficha): AppData => ({
  ...d,
  fichas: d.fichas.map((f) => (f.id === id ? fn(f) : f)),
});

// ---------- Fichas ----------

export function crearFicha(d: AppData, kind: FichaKind, id: string = newId()): { data: AppData; id: string } {
  const delKind = d.fichas.filter((f) => f.kind === kind);
  // Las unidades de trabajo empiezan en UT0: la nueva toma el primer número libre desde el 0.
  let numero = delKind.reduce((m, f) => Math.max(m, f.numero), 0) + 1;
  if (kind === 'unidad') {
    const usados = new Set(delKind.map((f) => f.numero));
    numero = 0;
    while (usados.has(numero)) numero += 1;
  }
  const orden = kind === 'unidad' && numero < Math.max(...delKind.map((f) => f.numero), -1)
    ? Math.min(...delKind.map((f) => f.orden), 1) - 1
    : delKind.reduce((m, f) => Math.max(m, f.orden), 0) + 1;
  const ficha: Ficha = { id, kind, numero, titulo: '', estado: 'sin_empezar', orden, pasos: [], enlaces: [], notas: [] };
  return { data: { ...d, fichas: [...d.fichas, ficha] }, id: ficha.id };
}

/**
 * Crea un apartado con código en su sitio del índice: detrás del apartado con el código anterior más cercano.
 * Si no hay ninguno anterior, va al principio de los apartados con código (o al final si no hay ninguno con código).
 */
export function insertarApartado(d: AppData, codigo: string, titulo: string, id: string = newId()): { data: AppData; id: string } {
  const apartados = d.fichas.filter((f) => f.kind === 'apartado').sort((a, b) => a.orden - b.orden);
  const conCodigo = apartados.filter((f) => f.codigo?.trim());
  const anteriores = conCodigo.filter((f) => compararCodigos(f.codigo!, codigo) < 0);
  const prev = anteriores.reduce<Ficha | undefined>((m, f) => (!m || compararCodigos(f.codigo!, m.codigo!) >= 0 ? f : m), undefined);
  let orden: number;
  if (prev) orden = prev.orden + 1;
  else if (conCodigo.length) orden = Math.min(...conCodigo.map((f) => f.orden));
  else orden = apartados.reduce((m, f) => Math.max(m, f.orden), 0) + 1;
  const numero = apartados.reduce((m, f) => Math.max(m, f.numero), 0) + 1;
  const ficha: Ficha = { id, kind: 'apartado', numero, codigo, titulo, estado: 'sin_empezar', orden, pasos: [], enlaces: [], notas: [] };
  const fichas = d.fichas.map((f) => (f.kind === 'apartado' && f.orden >= orden ? { ...f, orden: f.orden + 1 } : f));
  return { data: { ...d, fichas: [...fichas, ficha] }, id };
}

export function editarFicha(d: AppData, id: string, patch: Patch<Ficha>): AppData {
  return mapFicha(d, id, (f) => ({ ...f, ...patch }));
}

export function cambiarEstado(d: AppData, id: string, estado: Estado): AppData {
  return editarFicha(d, id, { estado });
}

export function borrarFicha(d: AppData, id: string): AppData {
  return {
    ...d,
    fichas: d.fichas.filter((f) => f.id !== id),
    tareas: d.tareas.map((t) => (t.fichaId === id ? { ...t, fichaId: undefined } : t)),
  };
}

/** Mueve una ficha una posición antes (-1) o después (+1) dentro de su tipo. */
export function moverFicha(d: AppData, id: string, dir: -1 | 1): AppData {
  const f = d.fichas.find((x) => x.id === id);
  if (!f) return d;
  const lista = d.fichas.filter((x) => x.kind === f.kind).sort((a, b) => a.orden - b.orden);
  const i = lista.findIndex((x) => x.id === id);
  const j = i + dir;
  if (j < 0 || j >= lista.length) return d;
  const other = lista[j];
  return {
    ...d,
    fichas: d.fichas.map((x) => (x.id === f.id ? { ...x, orden: other.orden } : x.id === other.id ? { ...x, orden: f.orden } : x)),
  };
}

/** Lleva una ficha justo antes (o después) de otra del mismo tipo, como al soltarla al arrastrar. Las demás no cambian de orden entre sí. */
export function moverFichaJuntoA(d: AppData, id: string, destinoId: string, despues: boolean): AppData {
  const f = d.fichas.find((x) => x.id === id);
  const destino = d.fichas.find((x) => x.id === destinoId);
  if (!f || !destino || f.kind !== destino.kind || f.id === destino.id) return d;
  const otras = d.fichas.filter((x) => x.kind === f.kind && x.id !== id).sort((a, b) => a.orden - b.orden);
  const i = otras.findIndex((x) => x.id === destinoId) + (despues ? 1 : 0);
  const orden = new Map([...otras.slice(0, i), f, ...otras.slice(i)].map((x, k) => [x.id, k + 1]));
  return { ...d, fichas: d.fichas.map((x) => (orden.has(x.id) ? { ...x, orden: orden.get(x.id)! } : x)) };
}

// Pasos
const OPCIONALES_PASO = ['estado', 'origenes', 'referencia', 'cita', 'notas', 'fecha', 'porComprobar'] as const;

/** Quita los campos opcionales vacíos ('' , [], false, undefined) para no guardarlos. */
function limpiarPaso(p: Paso): Paso {
  const out: Paso = { ...p };
  for (const k of OPCIONALES_PASO) {
    const v = out[k];
    if (v === undefined || v === false || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)) delete out[k];
  }
  return out;
}

/** Mantiene `hecho` y `estado` de acuerdo: el que cambia manda. */
function sincronizarEstado(p: Paso, patch: Patch<Paso>): Paso {
  if (patch.estado !== undefined) return { ...p, hecho: patch.estado === 'terminado' };
  if (patch.hecho !== undefined) return { ...p, estado: patch.hecho ? 'terminado' : 'sin_empezar' };
  return p;
}

export function anadirPaso(d: AppData, fichaId: string, texto: string, campos: CamposPaso = {}): AppData {
  const paso = limpiarPaso({ ...campos, id: newId(), texto, hecho: campos.estado === 'terminado' });
  return mapFicha(d, fichaId, (f) => ({ ...f, pasos: [...f.pasos, paso] }));
}
export function editarPaso(d: AppData, fichaId: string, pasoId: string, patch: Patch<Paso>): AppData {
  return mapFicha(d, fichaId, (f) => ({
    ...f,
    pasos: f.pasos.map((p) => (p.id === pasoId ? limpiarPaso(sincronizarEstado({ ...p, ...patch }, patch)) : p)),
  }));
}
export function borrarPaso(d: AppData, fichaId: string, pasoId: string): AppData {
  return mapFicha(d, fichaId, (f) => ({ ...f, pasos: f.pasos.filter((p) => p.id !== pasoId) }));
}

// Enlaces
export function anadirEnlace(d: AppData, fichaId: string, titulo: string, url: string, mostrar = false): AppData {
  const e: Enlace = { id: newId(), titulo, url, ...(mostrar ? { mostrar: true } : {}) };
  return mapFicha(d, fichaId, (f) => ({ ...f, enlaces: [...f.enlaces, e] }));
}
export function editarEnlace(d: AppData, fichaId: string, enlaceId: string, patch: Patch<Enlace>): AppData {
  return mapFicha(d, fichaId, (f) => ({ ...f, enlaces: f.enlaces.map((e) => (e.id === enlaceId ? { ...e, ...patch } : e)) }));
}
export function borrarEnlace(d: AppData, fichaId: string, enlaceId: string): AppData {
  return mapFicha(d, fichaId, (f) => ({ ...f, enlaces: f.enlaces.filter((e) => e.id !== enlaceId) }));
}

// Notas
export function anadirNota(d: AppData, fichaId: string, texto: string): AppData {
  const n: Nota = { id: newId(), texto, creada: new Date().toISOString() };
  return mapFicha(d, fichaId, (f) => ({ ...f, notas: [...f.notas, n] }));
}
export function editarNota(d: AppData, fichaId: string, notaId: string, texto: string): AppData {
  return mapFicha(d, fichaId, (f) => ({
    ...f,
    notas: f.notas.map((n) => (n.id === notaId ? { ...n, texto, editada: new Date().toISOString() } : n)),
  }));
}
export function borrarNota(d: AppData, fichaId: string, notaId: string): AppData {
  return mapFicha(d, fichaId, (f) => ({ ...f, notas: f.notas.filter((n) => n.id !== notaId) }));
}

// ---------- Mover contenido entre fichas ----------

type ListaFicha = 'pasos' | 'notas' | 'enlaces';

/** Mueve un paso, una nota o un enlace de una ficha a otra (al final de su lista). */
export function moverElemento(d: AppData, lista: ListaFicha, desdeId: string, elementoId: string, hastaId: string): AppData {
  if (desdeId === hastaId) return d;
  const desde = d.fichas.find((f) => f.id === desdeId);
  const elemento = (desde?.[lista] as Array<{ id: string }> | undefined)?.find((x) => x.id === elementoId);
  if (!desde || !elemento || !d.fichas.some((f) => f.id === hastaId)) return d;
  return {
    ...d,
    fichas: d.fichas.map((f) => {
      if (f.id === desdeId) return { ...f, [lista]: (f[lista] as Array<{ id: string }>).filter((x) => x.id !== elementoId) };
      if (f.id === hastaId) return { ...f, [lista]: [...(f[lista] as Array<{ id: string }>), elemento] };
      return f;
    }),
  };
}

// ---------- Normativa ----------

const mapPagina = (d: AppData, id: string, fn: (p: PaginaNormativa) => PaginaNormativa): AppData => ({
  ...d,
  normativa: d.normativa.map((p) => (p.id === id ? fn(p) : p)),
});

export function crearPagina(d: AppData, id: string = newId(), seccion?: 'consulta'): AppData {
  const orden = d.normativa.reduce((m, p) => Math.max(m, p.orden), 0) + 1;
  const p: PaginaNormativa = { id, titulo: '', texto: '', enlaces: [], orden, creada: new Date().toISOString(), ...(seccion ? { seccion } : {}) };
  return { ...d, normativa: [...d.normativa, p] };
}
export function editarPagina(d: AppData, id: string, patch: Patch<PaginaNormativa>): AppData {
  return mapPagina(d, id, (p) => ({ ...p, ...patch }));
}
export function borrarPagina(d: AppData, id: string): AppData {
  return { ...d, normativa: d.normativa.filter((p) => p.id !== id) };
}
export function moverPagina(d: AppData, id: string, dir: -1 | 1): AppData {
  const seccion = d.normativa.find((p) => p.id === id)?.seccion;
  // Se mueve solo entre las páginas de su misma sección (Normativa o Consulta).
  const lista = d.normativa.filter((p) => p.seccion === seccion).sort((a, b) => a.orden - b.orden);
  const i = lista.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= lista.length) return d;
  const a = lista[i], b = lista[j];
  return { ...d, normativa: d.normativa.map((p) => (p.id === a.id ? { ...p, orden: b.orden } : p.id === b.id ? { ...p, orden: a.orden } : p)) };
}
export function anadirEnlacePagina(d: AppData, id: string, titulo: string, url: string, mostrar = false): AppData {
  const e: Enlace = { id: newId(), titulo, url, ...(mostrar ? { mostrar: true } : {}) };
  return mapPagina(d, id, (p) => ({ ...p, enlaces: [...p.enlaces, e] }));
}
export function editarEnlacePagina(d: AppData, id: string, enlaceId: string, patch: Patch<Enlace>): AppData {
  return mapPagina(d, id, (p) => ({ ...p, enlaces: p.enlaces.map((e) => (e.id === enlaceId ? { ...e, ...patch } : e)) }));
}
export function borrarEnlacePagina(d: AppData, id: string, enlaceId: string): AppData {
  return mapPagina(d, id, (p) => ({ ...p, enlaces: p.enlaces.filter((e) => e.id !== enlaceId) }));
}

// ---------- Enlaces de «Consulta» (Programación) ----------

export function anadirConsulta(d: AppData, titulo: string, url: string): AppData {
  return { ...d, consulta: [...(d.consulta ?? []), { id: newId(), titulo, url }] };
}
export function borrarConsulta(d: AppData, id: string): AppData {
  return { ...d, consulta: (d.consulta ?? []).filter((e) => e.id !== id) };
}
export function moverConsulta(d: AppData, id: string, delta: -1 | 1): AppData {
  const lista = [...(d.consulta ?? [])];
  const i = lista.findIndex((e) => e.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= lista.length) return d;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  return { ...d, consulta: lista };
}

// ---------- Documentos de consulta (Programación) ----------

export function anadirDocumento(d: AppData, doc: Omit<DocumentoConsulta, 'id' | 'orden'>): AppData {
  const orden = d.documentos.reduce((m, x) => Math.max(m, x.orden), 0) + 1;
  return { ...d, documentos: [...d.documentos, { ...doc, id: newId(), orden }] };
}
export function editarDocumento(d: AppData, id: string, patch: Patch<DocumentoConsulta>): AppData {
  return { ...d, documentos: d.documentos.map((x) => (x.id === id ? { ...x, ...patch } : x)) };
}
export function borrarDocumento(d: AppData, id: string): AppData {
  return { ...d, documentos: d.documentos.filter((x) => x.id !== id) };
}

// ---------- Tareas ----------

export function crearTarea(d: AppData, t: Omit<Tarea, 'id'>): AppData {
  return { ...d, tareas: [...d.tareas, { ...t, id: newId() }] };
}
export function editarTarea(d: AppData, id: string, patch: Patch<Tarea>): AppData {
  return { ...d, tareas: d.tareas.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}
export function borrarTarea(d: AppData, id: string): AppData {
  return { ...d, tareas: d.tareas.filter((t) => t.id !== id) };
}

// ---------- Requisitos ----------

export function anadirRequisito(d: AppData, grupo: RequisitoGrupo, texto: string): AppData {
  const orden = d.requisitos.filter((r) => r.grupo === grupo).reduce((m, r) => Math.max(m, r.orden), 0) + 1;
  const r: Requisito = { id: newId(), grupo, texto, cumplido: false, orden };
  return { ...d, requisitos: [...d.requisitos, r] };
}
export function editarRequisito(d: AppData, id: string, patch: Patch<Requisito>): AppData {
  return { ...d, requisitos: d.requisitos.map((r) => (r.id === id ? { ...r, ...patch } : r)) };
}
export function borrarRequisito(d: AppData, id: string): AppData {
  return { ...d, requisitos: d.requisitos.filter((r) => r.id !== id) };
}

// ---------- Convocatoria ----------

export function anadirSeccion(d: AppData): AppData {
  const orden = d.convocatoria.reduce((m, s) => Math.max(m, s.orden), 0) + 1;
  const s: SeccionConvocatoria = { id: newId(), titulo: 'Nueva sección', texto: '', orden };
  return { ...d, convocatoria: [...d.convocatoria, s] };
}
export function editarSeccion(d: AppData, id: string, patch: Patch<SeccionConvocatoria>): AppData {
  return { ...d, convocatoria: d.convocatoria.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}
export function borrarSeccion(d: AppData, id: string): AppData {
  return { ...d, convocatoria: d.convocatoria.filter((s) => s.id !== id) };
}

// ---------- Ajustes ----------

export function editarAjustes(d: AppData, patch: Partial<Ajustes>): AppData {
  return { ...d, ajustes: { ...d.ajustes, ...patch } };
}

// ---------- Importar / exportar ----------

/** Completa datos guardados con versiones anteriores de la app (campos nuevos vacíos). */
export function migrar(d: AppData): AppData {
  return {
    ...d,
    normativa: Array.isArray(d.normativa) ? d.normativa : [],
    documentos: Array.isArray(d.documentos) ? d.documentos : [],
  };
}

export function validarAppData(x: unknown): x is AppData {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return o.version === 1 && Array.isArray(o.fichas) && Array.isArray(o.tareas) && Array.isArray(o.requisitos)
    && Array.isArray(o.convocatoria) && typeof o.ajustes === 'object';
}
