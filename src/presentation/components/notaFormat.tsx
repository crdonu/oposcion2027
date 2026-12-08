/* eslint-disable react-refresh/only-export-components */
// Formato de las notas: texto plano con marcas sencillas, fácil de leer
// también fuera de la app (copia de seguridad, Drive, Claude):
//   **texto**     → negrita
//   - texto       → viñeta (al principio de la línea)
//     - texto     → viñeta dentro de otra (dos espacios por cada nivel)
// Las notas antiguas, sin marcas, se ven igual que antes.
import type { JSONContent } from '@tiptap/react';
import { Fragment, type ReactNode } from 'react';
import { bloques, trozos, type Item } from '../../domain/textoNota';

function inline(linea: string): ReactNode {
  return trozos(linea).map(([t, b], i) => (b ? <strong key={i}>{t}</strong> : <Fragment key={i}>{t}</Fragment>));
}

function ListaRender({ items }: { items: Item[] }) {
  return <ul>{items.map((it, j) => <li key={j}>{inline(it.texto)}{it.hijos.length > 0 && <ListaRender items={it.hijos} />}</li>)}</ul>;
}

/** Muestra una nota guardada con su formato. */
export function NotaRender({ texto }: { texto: string }) {
  return (
    <div className="nota-text">
      {bloques(texto).map((b, i) =>
        b.tipo === 'lista'
          ? <ListaRender key={i} items={b.items} />
          : <p key={i}>{b.texto ? inline(b.texto) : ' '}</p>)}
    </div>
  );
}

// ---------- Conversión con el editor ----------

function inlineJson(linea: string): JSONContent[] {
  return trozos(linea).map(([text, bold]) => (bold ? { type: 'text', text, marks: [{ type: 'bold' }] } : { type: 'text', text }));
}

function listaJson(items: Item[]): JSONContent {
  return {
    type: 'bulletList',
    content: items.map((it) => ({
      type: 'listItem',
      content: [
        { type: 'paragraph', content: it.texto ? inlineJson(it.texto) : undefined },
        ...(it.hijos.length ? [listaJson(it.hijos)] : []),
      ],
    })),
  };
}

export function textoAJson(texto: string): JSONContent {
  const content: JSONContent[] = bloques(texto).map((b) =>
    b.tipo === 'lista' ? listaJson(b.items) : { type: 'paragraph', content: b.texto ? inlineJson(b.texto) : undefined });
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
}

function inlineTexto(nodes: JSONContent[] = []): string {
  return nodes.map((n) => {
    if (n.type === 'hardBreak') return ' ';
    const t = n.text ?? '';
    return n.marks?.some((m) => m.type === 'bold') && t.trim() ? `**${t}**` : t;
  }).join('');
}

function listaTexto(lista: JSONContent, nivel: number, lineas: string[]): void {
  for (const li of lista.content ?? []) {
    const parrafos: string[] = [];
    const sublistas: JSONContent[] = [];
    for (const hijo of li.content ?? []) {
      if (hijo.type === 'bulletList' || hijo.type === 'orderedList') sublistas.push(hijo);
      else parrafos.push(inlineTexto(hijo.content));
    }
    lineas.push(`${'  '.repeat(nivel)}- ${parrafos.filter((t) => t.length).join(' ')}`);
    for (const s of sublistas) listaTexto(s, nivel + 1, lineas);
  }
}

export function jsonATexto(doc: JSONContent): string {
  const lineas: string[] = [];
  for (const n of doc.content ?? []) {
    if (n.type === 'bulletList' || n.type === 'orderedList') listaTexto(n, 0, lineas);
    else lineas.push(inlineTexto(n.content));
  }
  while (lineas.length && !lineas[lineas.length - 1].trim()) lineas.pop();
  return lineas.join('\n');
}
