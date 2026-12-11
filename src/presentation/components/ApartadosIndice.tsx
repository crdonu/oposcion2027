// Apartados de la programación en galería, en el orden del índice: portada con el código, título, estado y pasos pendientes.
// Se pueden arrastrar para cambiarlas de sitio.
import type { Ficha } from '../../domain/entities';
import { pasosPendientes } from '../../domain/rules';
import { useArrastrarFichas } from './arrastrarFichas';
import { TarjetaNueva, TarjetaPagina } from './TarjetaPagina';

function Pendientes({ f }: { f: Ficha }) {
  const n = pasosPendientes(f);
  if (!f.pasos.length) return null;
  return <span className={`pendientes ${n ? '' : 'is-zero'}`}>{n ? `${n} ${n === 1 ? 'pendiente' : 'pendientes'}` : 'Sin pendientes'}</span>;
}

export function ApartadosIndice({ apartados, selectedId, onSelect, onNuevo }: {
  apartados: Ficha[]; selectedId?: string; onSelect: (id: string) => void; onNuevo?: () => void;
}) {
  const arrastre = useArrastrarFichas();
  return (
    <div className="grid-cards grid-paginas">
      {apartados.map((f) => (
        <TarjetaPagina key={f.id} f={f} portada={f.codigo?.trim() || `${f.numero}.`} seleccionada={f.id === selectedId}
          arrastre={arrastre} onSelect={onSelect} extra={<Pendientes f={f} />} />
      ))}
      {onNuevo && <TarjetaNueva texto="Nuevo apartado" onClick={onNuevo} />}
    </div>
  );
}
