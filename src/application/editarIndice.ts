// Índice de la programación editable por la usuaria: se escribe como texto
// («3.6.1 Contenidos del módulo y temporalización», una línea por apartado) y la app
// ajusta los apartados sin perder nada. Lo que ya no está en el índice pasa a «Sin colocar».
import type { AppData, Ficha } from '../domain/entities';
import { nombreFicha } from '../domain/rules';
import { newId } from './ids';

export const CODIGO_GENERAL = 'General';

export interface EntradaIndice { codigo: string; titulo: string }

const esGeneral = (f: Ficha) => (f.codigo ?? '').trim().toLowerCase() === CODIGO_GENERAL.toLowerCase();

/** Título comparable: sin tildes, mayúsculas, signos ni número delante. */
export const claveTitulo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/^\s*\d+(\.\d+)*\s*[.)-]?\s*/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'o', 'u', 'a', 'al', 'en', 'con', 'para', 'por', 'su', 'sus', 'un', 'una']);
// Se comparan las 6 primeras letras para que «metodológicas» y «metodológicos» cuenten como la misma palabra.
const palabras = (s: string) => new Set(claveTitulo(s).split(' ').filter((w) => w.length > 2 && !VACIAS.has(w)).map((w) => w.slice(0, 6)));

/** Parecido entre dos títulos (0 a 1), por palabras en común. */
function parecido(a: string, b: string): number {
  const pa = palabras(a), pb = palabras(b);
  if (!pa.size || !pb.size) return 0;
  let comunes = 0;
  for (const w of pa) if (pb.has(w)) comunes += 1;
  return comunes / Math.min(pa.size, pb.size);
}

const nivel = (codigo: string) => codigo.split('.').length - 1;

/** Los apartados del índice como texto, uno por línea, con sangría según el nivel. */
export function indiceComoTexto(d: AppData): string {
  return d.fichas
    .filter((f) => f.kind === 'apartado' && !f.fueraDeIndice && !esGeneral(f))
    .sort((a, b) => a.orden - b.orden)
    .map((f) => {
      const codigo = (f.codigo ?? '').trim() || String(f.numero);
      return `${'  '.repeat(nivel(codigo))}${codigo} ${f.titulo}`.trimEnd();
    })
    .join('\n');
}

/** Lee el índice escrito: cada línea que empieza por un número («3», «3.6.1», «3.6.1.») es un apartado. */
export function leerIndice(texto: string): { entradas: EntradaIndice[]; ignoradas: string[]; repetidos: string[] } {
  const entradas: EntradaIndice[] = [];
  const ignoradas: string[] = [];
  const repetidos: string[] = [];
  for (const bruta of texto.split('\n')) {
    const linea = bruta.replace(/^\s*(?:[-*•·]\s+)?/, '').replace(/\*\*/g, '').trim();
    if (!linea) continue;
    const m = /^(\d+(?:\.\d+)*)\.?\s+(.+)$/.exec(linea);
    if (!m) { ignoradas.push(linea); continue; }
    const codigo = m[1];
    if (entradas.some((e) => e.codigo === codigo)) { repetidos.push(codigo); continue; }
    entradas.push({ codigo, titulo: m[2].trim() });
  }
  return { entradas, ignoradas, repetidos };
}

export interface PlanIndice {
  mantienen: number;
  cambios: Array<{ antes: string; despues: string }>;
  nuevos: string[];
  sinColocar: string[];
  borrados: string[];
  ignoradas: string[];
  repetidos: string[];
}

const conContenido = (f: Ficha, d: AppData) =>
  f.pasos.length > 0 || f.notas.length > 0 || f.enlaces.length > 0 || f.estado !== 'sin_empezar' || d.tareas.some((t) => t.fichaId === f.id);

/**
 * Ajusta los apartados al índice escrito. Empareja cada línea con un apartado que ya existe
 * (mismo título; si no, título parecido, mejor aún con el mismo número) y conserva todo lo que tiene dentro.
 * Las líneas sin pareja crean apartados vacíos. Los apartados que sobran pasan a «Sin colocar»
 * (o se borran si están vacíos). «General» no se toca.
 */
export function aplicarIndice(d: AppData, texto: string): { data: AppData; plan: PlanIndice } {
  const { entradas, ignoradas, repetidos } = leerIndice(texto);
  const apartados = d.fichas.filter((f) => f.kind === 'apartado' && !esGeneral(f)).sort((a, b) => a.orden - b.orden);
  const pareja = new Map<number, Ficha>(); // índice de la entrada → apartado
  const usados = new Set<string>();

  // 1. Mismo título.
  entradas.forEach((e, i) => {
    const f = apartados.find((x) => !usados.has(x.id) && claveTitulo(x.titulo) === claveTitulo(e.titulo));
    if (f) { pareja.set(i, f); usados.add(f.id); }
  });
  // 2. Título parecido (con ventaja si coincide el número), de mejor a peor.
  const candidatos: Array<{ i: number; f: Ficha; p: number }> = [];
  entradas.forEach((e, i) => {
    if (pareja.has(i)) return;
    for (const f of apartados) {
      if (usados.has(f.id)) continue;
      const p = parecido(e.titulo, f.titulo) + ((f.codigo ?? '').trim() === e.codigo ? 0.25 : 0);
      if (p >= 0.6) candidatos.push({ i, f, p });
    }
  });
  candidatos.sort((a, b) => b.p - a.p);
  for (const c of candidatos) {
    if (pareja.has(c.i) || usados.has(c.f.id)) continue;
    pareja.set(c.i, c.f); usados.add(c.f.id);
  }

  const plan: PlanIndice = { mantienen: 0, cambios: [], nuevos: [], sinColocar: [], borrados: [], ignoradas, repetidos };
  const general = d.fichas.filter((f) => f.kind === 'apartado' && esGeneral(f));
  const otras = d.fichas.filter((f) => f.kind !== 'apartado');
  const maxNumero = apartados.reduce((m, f) => Math.max(m, f.numero), 0);
  const nuevosApartados: Ficha[] = [];
  let orden = 1;
  general.forEach((g) => nuevosApartados.push({ ...g, orden: orden++, fueraDeIndice: undefined }));

  entradas.forEach((e, i) => {
    const f = pareja.get(i);
    if (f) {
      const despues: Ficha = { ...f, codigo: e.codigo, titulo: e.titulo, orden: orden++, fueraDeIndice: undefined };
      if ((f.codigo ?? '').trim() !== e.codigo || f.titulo !== e.titulo || f.fueraDeIndice) {
        plan.cambios.push({ antes: f.fueraDeIndice ? `${nombreFicha(f)} (sin colocar)` : nombreFicha(f), despues: nombreFicha(despues) });
      } else plan.mantienen += 1;
      nuevosApartados.push(despues);
    } else {
      const nuevo: Ficha = {
        id: newId(), kind: 'apartado', numero: maxNumero + plan.nuevos.length + 1, codigo: e.codigo, titulo: e.titulo,
        estado: 'sin_empezar', orden: orden++, pasos: [], enlaces: [], notas: [],
      };
      plan.nuevos.push(nombreFicha(nuevo));
      nuevosApartados.push(nuevo);
    }
  });

  const borrar = new Set<string>();
  for (const f of apartados) {
    if (usados.has(f.id)) continue;
    if (!conContenido(f, d)) { borrar.add(f.id); plan.borrados.push(nombreFicha(f)); continue; }
    if (!f.fueraDeIndice) plan.sinColocar.push(nombreFicha(f));
    nuevosApartados.push({ ...f, orden: orden++, fueraDeIndice: true });
  }

  return { data: { ...d, fichas: [...otras, ...nuevosApartados] }, plan };
}

export const hayCambios = (p: PlanIndice) => p.cambios.length + p.nuevos.length + p.sinColocar.length + p.borrados.length > 0;
