// Apartados de la programación en tarjetas, en el orden del índice: código arriba, título, estado y pasos pendientes.
// Se pueden arrastrar para cambiarlas de sitio.
import type { Ficha } from '../../domain/entities';
import { pasosPendientes } from '../../domain/rules';
import { EstadoChip } from './ui';
import { useArrastrarFichas } from './arrastrarFichas';

function Pendientes({ f }: { f: Ficha }) {
  const n = pasosPendientes(f);
  if (!f.pasos.length) return null;
  return <span className={`pendientes ${n ? '' : 'is-zero'}`}>{n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Sin pendientes'}</span>;
}

export function ApartadosIndice({ apartados, color, selectedId, onSelect }: {
  apartados: Ficha[]; color: string; selectedId?: string; onSelect: (id: string) => void;
}) {
  const arrastre = useArrastrarFichas();
  if (!apartados.length) return <p className="muted empty">No hay nada aquí todavía.</p>;
  return (
    <div className="grid-cards">
      {apartados.map((f) => (
        <button key={f.id} className={`card ${f.id === selectedId ? 'is-selected' : ''} ${arrastre.clase(f)}`} onClick={() => onSelect(f.id)} {...arrastre.props(f)}>
          <span className="card-text">
            <span className="card-kicker" style={{ color }}>{f.codigo?.trim() || `${f.numero}.`}</span>
            <span className={`card-title ${f.titulo ? '' : 'is-empty'}`}>{f.titulo || 'Sin título'}</span>
          </span>
          <span className="card-foot"><EstadoChip estado={f.estado} /><Pendientes f={f} /></span>
        </button>
      ))}
    </div>
  );
}
