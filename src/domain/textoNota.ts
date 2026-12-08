// Formato del texto de las notas y páginas: párrafos, **negrita** y viñetas
// anidadas ("- " con dos espacios de sangría por nivel). Sin dependencias.
/** Elemento de una lista, con sus sublistas. */
export interface Item { texto: string; hijos: Item[] }
type Bloque = { tipo: 'parrafo'; texto: string } | { tipo: 'lista'; items: Item[] };

const VINETA = /^(\s*)[-•*]\s+(.*)$/;

/** Divide el texto en párrafos y listas (con anidamiento por sangría). */
export function bloques(texto: string): Bloque[] {
  const out: Bloque[] = [];
  let pila: Array<{ nivel: number; items: Item[] }> = [];
  for (const linea of texto.split('\n')) {
    const m = VINETA.exec(linea);
    if (!m) {
      pila = [];
      out.push({ tipo: 'parrafo', texto: linea });
      continue;
    }
    const nivel = Math.floor(m[1].replace(/\t/g, '  ').length / 2);
    const item: Item = { texto: m[2], hijos: [] };
    if (!pila.length) {
      const lista: Item[] = [];
      out.push({ tipo: 'lista', items: lista });
      pila = [{ nivel: 0, items: lista }];
    }
    while (pila.length > 1 && nivel < pila[pila.length - 1].nivel) pila.pop();
    const cima = pila[pila.length - 1];
    if (nivel > cima.nivel && cima.items.length) {
      const padre = cima.items[cima.items.length - 1];
      pila.push({ nivel, items: padre.hijos });
    }
    pila[pila.length - 1].items.push(item);
  }
  return out;
}

/** Trozos de una línea: [texto, negrita]. */
export function trozos(linea: string): Array<[string, boolean]> {
  return linea.split(/(\*\*[^*]+?\*\*)/g).filter(Boolean).map((t) =>
    t.startsWith('**') && t.endsWith('**') && t.length > 4 ? [t.slice(2, -2), true] : [t, false]);
}

