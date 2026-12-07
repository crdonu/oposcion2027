// Convierte todo el contenido de la app en un documento HTML legible
// (se guarda en Drive como documento de Google para que Claude pueda consultarlo).
import type { AppData, Enlace, Ficha, FichaKind, Nota } from '../domain/entities';
import { ESTADO_LABEL, TAREA_TIPO_LABEL } from '../domain/entities';
import { fichasDe, nombreFicha, progresoPasos } from '../domain/rules';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Texto de nota con **negrita** y viñetas "- " → HTML. */
function textoHtml(texto: string): string {
  const inline = (l: string) => esc(l).replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>');
  const out: string[] = [];
  let lista: string[] = [];
  const cerrar = () => { if (lista.length) { out.push(`<ul>${lista.map((i) => `<li>${i}</li>`).join('')}</ul>`); lista = []; } };
  for (const linea of texto.split('\n')) {
    const m = /^\s*[-•]\s+(.*)$/.exec(linea);
    if (m) { lista.push(inline(m[1])); continue; }
    cerrar();
    if (linea.trim()) out.push(`<p>${inline(linea)}</p>`);
  }
  cerrar();
  return out.join('');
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

function fichaHtml(f: Ficha): string {
  const pp = progresoPasos(f);
  const partes = [
    `<h3>${esc(nombreFicha(f))}</h3>`,
    `<p>Estado: ${ESTADO_LABEL[f.estado]}${pp.total ? ` · ${pp.hechos} de ${pp.total} pasos hechos` : ''}</p>`,
  ];
  if (f.pasos.length) partes.push(`<p><b>Pasos</b></p><ul>${f.pasos.map((p) => `<li>${p.hecho ? '[hecho] ' : '[pendiente] '}${esc(p.texto)}</li>`).join('')}</ul>`);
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
  const req = (grupo: 'contenido' | 'formato') => {
    const l = data.requisitos.filter((r) => r.grupo === grupo).sort((a, b) => a.orden - b.orden);
    return `<h3>Requisitos de ${grupo} (${l.filter((r) => r.cumplido).length} de ${l.length} cumplidos)</h3><ul>${l.map((r) => `<li>${r.cumplido ? '[cumplido] ' : '[pendiente] '}${esc(r.texto)}</li>`).join('')}</ul>`;
  };
  const docs = [...data.documentos].sort((a, b) => a.orden - b.orden);
  const paginas = [...data.normativa].sort((a, b) => a.orden - b.orden);
  const conv = [...data.convocatoria].sort((a, b) => a.orden - b.orden);
  const hora = ahora.toLocaleString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Oposición – contenido de la app</title></head><body>
<h1>Oposición – contenido de la app</h1>
<p>Copia automática de todo lo escrito en la aplicación de la oposición. Actualizada el ${hora}. No editar aquí: los cambios se hacen en la aplicación.</p>
<h2>Planificación (calendario)</h2>
<p>${tareas.length} tareas: ${tareas.filter((t) => t.hecha).length} hechas, ${tareas.filter((t) => !t.hecha && t.fecha < hoy).length} atrasadas, ${tareas.filter((t) => !t.hecha && t.fecha >= hoy).length} pendientes. Fin del estudio: ${fecha(data.ajustes.finEstudio)}. Examen: ${fecha(data.ajustes.fechaExamen)}.</p>
${tareas.length ? `<ul>${tareas.map(filaTarea).join('')}</ul>` : ''}
<h2>Programación</h2>
${fichasDe(data, 'apartado').map(fichaHtml).join('')}
${listaFichas(data, 'unidad', 'Unidades didácticas')}
${req('contenido')}${req('formato')}
<h3>Documentos de consulta</h3>
${docs.length ? `<ul>${docs.map((d) => `<li><a href="${esc(d.url)}">${esc(d.titulo)}</a>${d.explicacion ? ` — ${esc(d.explicacion)}` : ''} — ${esc(d.url)}</li>`).join('')}</ul>` : '<p>Ninguno.</p>'}
${listaFichas(data, 'tema', 'Temario')}
${listaFichas(data, 'caso', 'Casos prácticos')}
<h2>Normativa</h2>
${paginas.length ? paginas.map((p) => `<h3>${esc(p.titulo || 'Sin título')}</h3>${textoHtml(p.texto)}${enlacesHtml(p.enlaces)}`).join('') : '<p>Ninguna página.</p>'}
<h2>Convocatoria</h2>
${conv.map((s) => `<h3>${esc(s.titulo)}</h3>${textoHtml(s.texto.replace(/^•\s*/gm, '- '))}`).join('')}
</body></html>`;
}
