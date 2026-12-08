// Apartados de la programación agrupados por el índice: los de nivel 0 (Introducción, A, B…) hacen de
// encabezado y los de nivel 1 y 2 van debajo, en tarjetas.
import type { Ficha } from '../../domain/entities';
import { nivelApartado, nombreFicha, pasosPendientes } from '../../domain/rules';
import { EstadoChip } from './ui';

interface Grupo { cabeza?: Ficha; items: Ficha[] }

const codigo = (f: Ficha) => f.codigo?.trim() || undefined;
const esPalabra = (c: string) => /^[\p{L} ]{2,}$/u.test(c);

function agrupar(apartados: Ficha[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const f of apartados) {
    const c = codigo(f);
    if (c && nivelApartado(c) === 0) grupos.push({ cabeza: f, items: [] });
    else if (grupos.length) grupos[grupos.length - 1].items.push(f);
    else grupos.push({ items: [f] });
  }
  return grupos;
}

function Pendientes({ f }: { f: Ficha }) {
  const n = pasosPendientes(f);
  if (!f.pasos.length) return null;
  return <span className={`pendientes ${n ? '' : 'is-zero'}`}>{n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Sin pendientes'}</span>;
}

export function ApartadosIndice({ apartados, color, selectedId, onSelect }: {
  apartados: Ficha[]; color: string; selectedId?: string; onSelect: (id: string) => void;
}) {
  if (!apartados.length) return <p className="muted empty">No hay nada aquí todavía.</p>;
  return (
    <div className="indice">
      {agrupar(apartados).map((g, i) => (
        <section key={g.cabeza?.id ?? `sin-${i}`} className="indice-grupo">
          {g.cabeza && (
            <button className={`indice-cabeza ${g.cabeza.id === selectedId ? 'is-selected' : ''}`} onClick={() => onSelect(g.cabeza!.id)}>
              <span className="indice-cabeza-texto">
                {esPalabra(codigo(g.cabeza)!)
                  ? <span className="indice-titulo">{nombreFicha(g.cabeza)}</span>
                  : <><span className="indice-codigo" style={{ color }}>{codigo(g.cabeza)}</span><span className="indice-titulo">{g.cabeza.titulo || 'Sin título'}</span></>}
              </span>
              <span className="indice-meta"><Pendientes f={g.cabeza} /><EstadoChip estado={g.cabeza.estado} /></span>
            </button>
          )}
          {g.items.length > 0 && (
            <div className="grid-cards grid-dense indice-items">
              {g.items.map((f, j) => {
                const c = codigo(f);
                const esSub = (x?: Ficha) => !!x && nivelApartado(codigo(x)) === 2;
                // Un apartado con subapartados (o el que va después de ellos) empieza fila.
                const fila = !esSub(f) && (esSub(g.items[j + 1]) || esSub(g.items[j - 1]));
                return (
                  <button key={f.id} className={`card ${esSub(f) ? 'card-sub' : ''} ${fila ? 'card-fila' : ''} ${f.id === selectedId ? 'is-selected' : ''}`} onClick={() => onSelect(f.id)}>
                    <span className="card-text">
                      <span className="card-kicker" style={{ color }}>{c ?? `${f.numero}.`}</span>
                      <span className={`card-title ${f.titulo ? '' : 'is-empty'}`}>{f.titulo || 'Sin título'}</span>
                    </span>
                    <span className="card-foot"><EstadoChip estado={f.estado} /><Pendientes f={f} /></span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
