// Convierte todo el contenido de la app en un documento HTML legible
// (se guarda en Drive como documento de Google para que Claude pueda consultarlo).
import type { AppData, Enlace, Ficha, FichaKind, Nota, Paso } from '../domain/entities';
import { ESTADO_LABEL, ESTADO_PASO_LABEL, ORIGEN_LABEL, TAREA_TIPO_LABEL } from '../domain/entities';
import { estadoPaso, etiquetaFicha, fichasDe, nombreFicha, pasosConFecha, progresoPasos } from '../domain/rules';
import { bloques, trozos, type Item } from '../domain/textoNota';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Texto de nota con **negrita** y viñetas (anidadas) → HTML. */
function textoHtml(texto: string): string {
  const inline = (l: string) => trozos(l).map(([t, b]) => (b ? `<b>${esc(t)}</b>` : esc(t))).join('');
  const lista = (items: Item[]): string => `<ul>${items.map((it) => `<li>${inline(it.texto)}${it.hijos.length ? lista(it.hijos) : ''}</li>`).join('')}</ul>`;
  return bloques(texto).map((b) => (b.tipo === 'lista' ? lista(b.items) : b.texto.trim() ? `<p>${inline(b.texto)}</p>` : '')).join('');
}

const fecha = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

function enlacesHtml(enlaces: Enlace[]): string {
  if (!enlaces.length) return '';
  return `<p><b>Enlaces</b></p><ul>${enlaces.map((e) => `<li><a href="${esc(e.url)}">${esc(e.titulo)}</a> — ${esc(e.url)}</li>`).join('')}</ul>`;
}

function notasHtml(notas: Nota[]): string {
  if (!notas.length) return '';
  return [...notas].sort((a, b) => a.creada.localeCompare(b.creada))
    .map((n) => `<p><i>Nota del ${fecha(n.creada)}</i></p>${textoHtml(n.texto)}`).join('');
}

/** Un paso con su estado y, si los tiene: quién lo pide, referencia, fecha, «sin comprobar», qué dice y notas. */
function pasoHtml(p: Paso): string {
  const datos = [
    p.origenes?.length ? `Quién lo pide: ${p.origenes.map((o) => ORIGEN_LABEL[o]).join(', ')}` : '',
    p.referencia ? `Referencia: ${esc(p.referencia)}` : '',
    p.fecha ? `Cuándo: ${fecha(p.fecha)}` : '',
    p.porComprobar ? 'Sin comprobar' : '',
  ].filter(Boolean);
  return `<li>[${ESTADO_PASO_LABEL[estadoPaso(p)]}] ${esc(p.texto)}`
    + (datos.length ? `<br>${datos.join(' · ')}` : '')
    + (p.cita ? `<p><i>Qué dice:</i></p>${textoHtml(p.cita)}` : '')
    + (p.notas ? `<p><i>Notas:</i></p>${textoHtml(p.notas)}` : '')
    + '</li>';
}

function fichaHtml(f: Ficha): string {
  const pp = progresoPasos(f);
  const partes = [
    `<h3>${esc(nombreFicha(f))}</h3>`,
    `<p>Estado: ${ESTADO_LABEL[f.estado]}${pp.total ? ` · ${pp.hechos} de ${pp.total} pasos hechos` : ''}</p>`,
  ];
  if (f.pasos.length) partes.push(`<p><b>Pasos</b></p><ul>${f.pasos.map(pasoHtml).join('')}</ul>`);
  partes.push(notasHtml(f.notas), enlacesHtml(f.enlaces));
  return partes.join('');
}

const tieneContenido = (f: Ficha) => Boolean(f.titulo || f.pasos.length || f.notas.length || f.enlaces.length || f.estado !== 'sin_empezar');

function listaFichas(data: AppData, kind: FichaKind, titulo: string): string {
  const fichas = fichasDe(data, kind);
  const conContenido = fichas.filter(tieneContenido);
  const resumen = `<p>${fichas.length} en total. ${['terminado', 'en_curso', 'sin_empezar'].map((e) => `${ESTADO_LABEL[e as 'terminado']}: ${fichas.filter((f) => f.estado === e).length}`).join(' · ')}.</p>`;
  const resto = fichas.filter((f) => !tieneContenido(f));
  return `<h2>${titulo}</h2>${resumen}${conContenido.map(fichaHtml).join('')}${resto.length ? `<p>Sin contenido todavía: ${resto.map((f) => esc(nombreFicha(f))).join(', ')}.</p>` : ''}`;
}

export function contenidoDocumento(data: AppData, hoy: string, ahora: Date = new Date()): string {
  const tareas = [...data.tareas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const nombre = (id: string | undefined, titulo: string) => {
    const f = data.fichas.find((x) => x.id === id);
    if (!f) return '';
    const n = nombreFicha(f);
    return titulo.includes(f.titulo || n) ? '' : ` (${n})`;
  };
  const filaTarea = (t: (typeof tareas)[number]) => {
    const estado = t.hecha ? 'hecha' : t.fecha < hoy ? 'ATRASADA' : 'pendiente';
    return `<li>${fecha(t.fecha)} — ${esc(t.titulo)}${esc(nombre(t.fichaId, t.titulo))} · ${TAREA_TIPO_LABEL[t.tipo]} · ${estado}</li>`;
  };
  const conFecha = pasosConFecha(data);
  const filaPaso = ({ ficha, paso }: (typeof conFecha)[number]) => {
    const e = estadoPaso(paso);
    const estado = e !== 'terminado' && paso.fecha! < hoy ? 'ATRASADO' : ESTADO_PASO_LABEL[e];
    return `<li>${fecha(paso.fecha!)} — ${esc(etiquetaFicha(ficha))} · ${esc(paso.texto)} · ${estado}</li>`;
  };
  const req = (grupo: 'contenido' | 'formato') => {
    const l = data.requisitos.filter((r) => r.grupo === grupo).sort((a, b) => a.orden - b.orden);
    return `<h3>Requisitos de ${grupo} (${l.filter((r) => r.cumplido).length} de ${l.length} cumplidos)</h3><ul>${l.map((r) => `<li>${r.cumplido ? '[cumplido] ' : '[pendiente] '}${esc(r.texto)}</li>`).join('')}</ul>`;
  };
  const docs = [...data.documentos].sort((a, b) => a.orden - b.orden);
  const todasPaginas = [...data.normativa].sort((a, b) => a.orden - b.orden);
  const paginas = todasPaginas.filter((p) => !p.seccion);
  const paginasConsulta = todasPaginas.filter((p) => p.seccion === 'consulta');
  const paginaHtml = (p: (typeof todasPaginas)[number], h: string) => `<${h}>${esc(p.titulo || 'Sin título')}</${h}>${textoHtml(p.texto)}${enlacesHtml(p.enlaces)}`;
  const conv = [...data.convocatoria].sort((a, b) => a.orden - b.orden);
  const hora = ahora.toLocaleString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Oposición – contenido de la app</title></head><body>
<h1>Oposición – contenido de la app</h1>
<p>Copia automática de todo lo escrito en la aplicación de la oposición. Actualizada el ${hora}. No editar aquí: los cambios se hacen en la aplicación.</p>
<h2>Planificación (calendario)</h2>
<p>${tareas.length} tareas: ${tareas.filter((t) => t.hecha).length} hechas, ${tareas.filter((t) => !t.hecha && t.fecha < hoy).length} atrasadas, ${tareas.filter((t) => !t.hecha && t.fecha >= hoy).length} pendientes. Fin del estudio: ${fecha(data.ajustes.finEstudio)}. Examen: ${fecha(data.ajustes.fechaExamen)}.</p>
${tareas.length ? `<ul>${tareas.map(filaTarea).join('')}</ul>` : ''}
${conFecha.length ? `<h3>Pasos con fecha</h3><ul>${conFecha.map(filaPaso).join('')}</ul>` : ''}
<h2>Programación</h2>
${fichasDe(data, 'apartado').filter((f) => !f.fueraDeIndice).map(fichaHtml).join('')}
${fichasDe(data, 'apartado').some((f) => f.fueraDeIndice) ? `<h3>Sin colocar (ya no están en el índice)</h3>${fichasDe(data, 'apartado').filter((f) => f.fueraDeIndice).map(fichaHtml).join('')}` : ''}
${listaFichas(data, 'unidad', 'Unidades de trabajo')}
${req('contenido')}${req('formato')}
${paginasConsulta.length ? `<h3>Consulta</h3>${paginasConsulta.map((p) => paginaHtml(p, 'h4')).join('')}` : ''}
<h3>Documentos de consulta</h3>
${docs.length ? `<ul>${docs.map((d) => `<li><a href="${esc(d.url)}">${esc(d.titulo)}</a>${d.explicacion ? ` — ${esc(d.explicacion)}` : ''} — ${esc(d.url)}</li>`).join('')}</ul>` : '<p>Ninguno.</p>'}
${listaFichas(data, 'tema', 'Temario')}
${listaFichas(data, 'caso', 'Casos prácticos')}
<h2>Normativa</h2>
${paginas.length ? paginas.map((p) => paginaHtml(p, 'h3')).join('') : '<p>Ninguna página.</p>'}
<h2>Convocatoria</h2>
${conv.map((s) => `<h3>${esc(s.titulo)}</h3>${textoHtml(s.texto.replace(/^•\s*/gm, '- '))}`).join('')}
</body></html>`;
}
