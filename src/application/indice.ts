// Índice de la programación (apartados con código) y paso de los apartados antiguos (1–11) a este índice.
import type { AppData, Ficha } from '../domain/entities';
import { fichasDe, nombreFicha, normalizarCodigo } from '../domain/rules';
import { newId } from './ids';

/** Índice de la programación, en orden: [código, título]. */
export const INDICE: Array<[string, string]> = [
  ['Introducción', 'Identificación del título y del módulo (denominación, duración y curso)'],
  ['A', 'Fundamentación'],
  ['A.1', 'Legislación'],
  ['A.2', 'Aspectos psicopedagógicos'],
  ['A.3', 'Contextualización: entorno, centro y alumnado'],
  ['B', 'Desarrollo curricular'],
  ['B.1', 'Competencia general, competencias profesionales y para la empleabilidad y estándares de competencia'],
  ['B.2', 'Objetivos generales del ciclo relacionados con el módulo'],
  ['B.3', 'Resultados de aprendizaje, criterios de evaluación y contenidos'],
  ['B.3.1', 'Relación entre resultados de aprendizaje, criterios de evaluación y contenidos'],
  ['B.3.2', 'Contenidos transversales: igualdad, prevención de la violencia y no discriminación'],
  ['B.4', 'Unidades didácticas'],
  ['B.4.1', 'Relación de unidades didácticas'],
  ['B.4.2', 'Secuenciación y distribución temporal'],
  ['B.4.3', 'Desarrollo de las unidades: competencias, contenidos y actividades'],
  ['B.5', 'Metodología'],
  ['B.5.1', 'Principios y estrategias metodológicas'],
  ['B.5.2', 'Actividades de enseñanza-aprendizaje'],
  ['B.5.3', 'Organización y recursos didácticos'],
  ['B.5.4', 'Formación en la empresa'],
  ['B.6', 'Evaluación del alumnado'],
  ['B.6.1', 'Actividades e instrumentos de evaluación'],
  ['B.6.2', 'Criterios de calificación'],
  ['B.6.3', 'Refuerzo y recuperación'],
  ['B.7', 'Medidas de atención al alumnado con necesidades específicas de apoyo educativo: adaptaciones de acceso y diseño universal'],
  ['B.8', 'Evaluación de la propia práctica docente'],
  ['Conclusión', 'Conclusión'],
  ['Bibliografía', 'Bibliografía (de aula y departamento, y webgrafía)'],
];

/** Pasos con los que empiezan algunos apartados. */
export const PASOS_INICIALES: Record<string, string[]> = {
  'Introducción': ['Denominación', 'Código', 'Duración', 'Curso', 'Régimen dual'],
  'B.3.1': ['Tabla de RA, CE y contenidos'],
  'B.5.4': ['Protocolos de renuncia'],
  'B.7': ['Principio de diseño universal', 'Medidas generales', 'Medidas específicas', 'Adaptaciones de acceso'],
};

/** Código del apartado de la sección «Unidades didácticas». */
export const CODIGO_UNIDADES = 'B.4.3';

/** Apartado para las correcciones que afectan a todo el documento. */
export const CODIGO_GENERAL = 'General';

/** Apartados antiguos (por título) y en qué se convierten. `null`: se une a «Introducción». */
const CONVERSION: Array<[string, string | null]> = [
  ['Introducción', 'Introducción'],
  ['Fundamentación', 'A'],
  ['Contextualización', 'A.3'],
  ['Identificación del título y del módulo', null],
  ['Elementos curriculares', 'B'],
  ['Unidades didácticas', 'B.4'],
  ['Metodología', 'B.5'],
  ['Formación en empresa (FP Dual)', 'B.5.4'],
  ['Evaluación', 'B.6'],
  ['Atención a la diversidad', 'B.7'],
  ['Evaluación de la propia práctica docente', 'B.8'],
];

const tituloDe = (codigo: string) => INDICE.find(([c]) => c === codigo)?.[1] ?? codigo;

/** Título comparable: sin tildes, mayúsculas, signos ni número delante («5. Metodología» → «metodologia»). */
const clave = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/^\s*\d+\s*[.)-]?\s*/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function nuevoApartado(codigo: string, titulo: string, numero: number, orden: number): Ficha {
  return {
    id: newId(), kind: 'apartado', numero, codigo, titulo, estado: 'sin_empezar', orden,
    pasos: (PASOS_INICIALES[codigo] ?? []).map((texto) => ({ id: newId(), texto, hecho: false })),
    enlaces: [], notas: [],
  };
}

/** Un paso «antiguo» es el que no dice quién lo pide: los de la hoja de correcciones lo dicen todos. */
const esPasoAntiguo = (p: { origenes?: unknown[] }) => !p.origenes?.length;

/**
 * Borra los pasos antiguos de los apartados y deja solo los de la hoja de correcciones.
 * No toca notas, enlaces, tareas ni los pasos de temas, casos y unidades.
 * Herramienta de un solo uso: se quitará de Ajustes cuando ya no haga falta.
 */
export function quitarPasosAntiguos(d: AppData): { data: AppData; plan: PlanConversion } {
  const lineas: LineaConversion[] = [];
  let conNotas = 0;
  let total = 0;
  for (const f of fichasDe(d, 'apartado')) {
    const viejos = f.pasos.filter(esPasoAntiguo);
    if (!viejos.length) continue;
    total += viejos.length;
    conNotas += viejos.filter((p) => p.notas?.trim() || p.cita?.trim()).length;
    const quedan = f.pasos.length - viejos.length;
    lineas.push({
      donde: nombreFicha(f),
      que: `Se ${viejos.length === 1 ? 'borra 1 paso' : `borran ${viejos.length} pasos`} (${quedan === 1 ? 'queda 1' : `quedan ${quedan}`}):\n`
        + viejos.map((p) => `• ${p.texto}`).join('\n'),
    });
  }
  const avisos = conNotas ? [`${conNotas === 1 ? '1 de estos pasos tiene' : `${conNotas} de estos pasos tienen`} notas escritas: se borran con el paso.`] : [];
  const fichas = d.fichas.map((f) => (f.kind === 'apartado' && f.pasos.some(esPasoAntiguo) ? { ...f, pasos: f.pasos.filter((p) => !esPasoAntiguo(p)) } : f));
  return { data: { ...d, fichas }, plan: { lineas, avisos, cambios: total } };
}

export interface LineaConversion { donde: string; que: string }
export interface PlanConversion { lineas: LineaConversion[]; avisos: string[]; cambios: number }

/**
 * Pasa los apartados antiguos al índice nuevo. Conserva id, pasos, notas, enlaces, estado y tareas
 * de cada apartado; el antiguo «Identificación del título y del módulo» se une a «Introducción».
 * Se puede repetir sin duplicar nada.
 */
export function convertirIndice(d: AppData): { data: AppData; plan: PlanConversion } {
  const lineas: LineaConversion[] = [];
  const avisos: string[] = [];
  let fichas = [...d.fichas];
  let tareas = d.tareas;
  const apartados = () => fichas.filter((f) => f.kind === 'apartado');
  const conCodigo = (codigo: string) => apartados().find((f) => f.codigo && normalizarCodigo(f.codigo) === normalizarCodigo(codigo));
  const sinCodigo = () => apartados().filter((f) => !f.codigo?.trim());
  const cambiar = (id: string, fn: (f: Ficha) => Ficha) => { fichas = fichas.map((f) => (f.id === id ? fn(f) : f)); };

  // 1. Poner código y título nuevos a los apartados antiguos (buscados por título).
  const aUnir: Ficha[] = [];
  const noEncontrados: string[] = [];
  let encontrados = 0;
  for (const [viejo, codigo] of CONVERSION) {
    const f = sinCodigo().find((x) => clave(x.titulo) === clave(viejo));
    if (!f) { noEncontrados.push(viejo); continue; }
    encontrados += 1;
    if (codigo === null) { aUnir.push(f); continue; }
    if (conCodigo(codigo)) {
      avisos.push(`Ya hay un apartado ${codigo}: «${nombreFicha(f)}» se queda como está.`);
      continue;
    }
    const antes = nombreFicha(f);
    cambiar(f.id, (x) => ({ ...x, codigo, titulo: tituloDe(codigo) }));
    lineas.push({ donde: antes, que: `pasa a ser ${nombreFicha({ ...f, codigo, titulo: tituloDe(codigo) })}` });
  }
  // Si no se encontró ninguno, es que ya se habían pasado: no hay nada que avisar.
  if (encontrados) for (const viejo of noEncontrados) avisos.push(`No se ha encontrado el apartado «${viejo}»: no se cambia nada para él.`);

  // 2. Crear los apartados del índice que falten.
  const maxNumero = () => apartados().reduce((m, f) => Math.max(m, f.numero), 0);
  const creados: string[] = [];
  for (const [codigo, titulo] of INDICE) {
    if (conCodigo(codigo)) continue;
    fichas.push(nuevoApartado(codigo, titulo, maxNumero() + 1, 0));
    creados.push(codigo);
  }
  if (creados.length) lineas.push({ donde: 'Apartados nuevos', que: creados.join(', ') });

  // 3. Unir «Identificación del título y del módulo» a «Introducción».
  const intro = conCodigo('Introducción');
  for (const f of aUnir) {
    if (!intro) break;
    const textos = new Set(intro.pasos.map((p) => p.texto.trim().toLowerCase()));
    const pasos = f.pasos.filter((p) => !textos.has(p.texto.trim().toLowerCase()));
    cambiar(intro.id, (x) => ({ ...x, pasos: [...x.pasos, ...pasos], notas: [...x.notas, ...f.notas], enlaces: [...x.enlaces, ...f.enlaces] }));
    const nTareas = tareas.filter((t) => t.fichaId === f.id).length;
    tareas = tareas.map((t) => (t.fichaId === f.id ? { ...t, fichaId: intro.id } : t));
    fichas = fichas.filter((x) => x.id !== f.id);
    const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
    const partes = [
      n(pasos.length, 'paso', 'pasos'), n(f.notas.length, 'nota', 'notas'), n(f.enlaces.length, 'enlace', 'enlaces'),
      ...(nTareas ? [n(nTareas, 'tarea', 'tareas')] : []),
    ];
    lineas.push({ donde: nombreFicha(f), que: `se une a Introducción (${partes.join(', ')}) y después se borra` });
    if (f.pasos.length > pasos.length) avisos.push(`${f.pasos.length - pasos.length} pasos de «${nombreFicha(f)}» ya estaban en Introducción y no se repiten.`);
  }

  // 4. Ordenar: primero el índice, en su orden; después los demás apartados, como estaban.
  const enIndice = new Map(INDICE.map(([c], i) => [normalizarCodigo(c), i]));
  enIndice.set(normalizarCodigo(CODIGO_GENERAL), -1); // «Todo el documento» va antes que el índice
  const posicion = (f: Ficha) => (f.codigo ? enIndice.get(normalizarCodigo(f.codigo)) : undefined);
  const ordenados = [...apartados()].sort((a, b) => {
    const pa = posicion(a), pb = posicion(b);
    if (pa !== undefined && pb !== undefined) return pa - pb;
    if (pa !== undefined) return -1;
    if (pb !== undefined) return 1;
    return a.orden - b.orden;
  });
  const nuevoOrden = new Map(ordenados.map((f, i) => [f.id, i + 1]));
  const antesOrden = new Map(fichasDe(d, 'apartado').map((f) => [f.id, f.orden]));
  const reordenados = ordenados.filter((f) => antesOrden.has(f.id) && antesOrden.get(f.id) !== nuevoOrden.get(f.id)).length;
  fichas = fichas.map((f) => (nuevoOrden.has(f.id) ? { ...f, orden: nuevoOrden.get(f.id)! } : f));
  if (reordenados && !lineas.length) lineas.push({ donde: 'Orden', que: 'se ordenan los apartados como el índice' });
  // Lo que hay hasta aquí son cambios; lo que sigue es solo informativo.
  const cambios = lineas.length;
  const fuera = ordenados.filter((f) => posicion(f) === undefined);
  if (fuera.length && cambios) lineas.push({ donde: 'Al final', que: `${fuera.length === 1 ? 'queda 1 apartado' : `quedan ${fuera.length} apartados`} que no están en el índice: ${fuera.map(nombreFicha).join(', ')}` });
  return { data: { ...d, fichas, tareas }, plan: { lineas, avisos, cambios } };
}
