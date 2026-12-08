import { FICHA_PREFIX, type Ficha } from '../../domain/entities';
import { EstadoChip } from './ui';
import { useArrastrarFichas } from './arrastrarFichas';
import { TarjetaNueva, TarjetaPagina } from './TarjetaPagina';

/** Tarjetas de fichas, que se pueden arrastrar. Con `galeria`, como páginas con portada y una tarjeta para crear otra. */
export function FichaGrid({ fichas, color, selectedId, onSelect, cols = 'grid-cards', showPrefix = true, galeria = false, nuevo }: {
  fichas: Ficha[]; color: string; selectedId?: string; onSelect: (id: string) => void; cols?: string; showPrefix?: boolean;
  galeria?: boolean; nuevo?: { texto: string; onClick: () => void };
}) {
  const arrastre = useArrastrarFichas();
  const etiqueta = (f: Ficha) => (showPrefix ? `${FICHA_PREFIX[f.kind]} ${f.numero}` : `${f.numero}.`);
  if (galeria) {
    return (
      <div className="grid-cards grid-paginas">
        {fichas.map((f) => (
          <TarjetaPagina key={f.id} f={f} portada={etiqueta(f)} seleccionada={f.id === selectedId} arrastre={arrastre} onSelect={onSelect} />
        ))}
        {nuevo && <TarjetaNueva texto={nuevo.texto} onClick={nuevo.onClick} />}
      </div>
    );
  }
  if (!fichas.length) return <p className="muted empty">No hay nada aquí todavía.</p>;
  return (
    <div className={cols}>
      {fichas.map((f) => (
        <button key={f.id} className={`card ${f.id === selectedId ? 'is-selected' : ''} ${arrastre.clase(f)}`} onClick={() => onSelect(f.id)} {...arrastre.props(f)}>
          <span className="card-text">
            <span className="card-kicker" style={{ color }}>{etiqueta(f)}</span>
            <span className={`card-title ${f.titulo ? '' : 'is-empty'}`}>{f.titulo || 'Sin título'}</span>
          </span>
          <EstadoChip estado={f.estado} />
        </button>
      ))}
    </div>
  );
}
