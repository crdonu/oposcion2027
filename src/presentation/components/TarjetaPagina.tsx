// Tarjeta de galería, como una página: portada con el código («A», «Tema 3») y, debajo, el título y las etiquetas.
import type { ReactNode } from 'react';
import type { Ficha } from '../../domain/entities';
import { Icon } from './Icons';
import { EstadoChip } from './ui';
import { useArrastrarFichas } from './arrastrarFichas';

export function TarjetaPagina({ f, portada, seleccionada, arrastre, onSelect, extra }: {
  f: Ficha; portada: string; seleccionada: boolean; arrastre: ReturnType<typeof useArrastrarFichas>;
  onSelect: (id: string) => void; extra?: ReactNode;
}) {
  return (
    <button className={`card card-pagina ${seleccionada ? 'is-selected' : ''} ${arrastre.clase(f)}`} onClick={() => onSelect(f.id)} {...arrastre.props(f)}>
      <span className="pagina-portada">{portada}</span>
      <span className="pagina-cuerpo">
        <span className="tarjeta-titulo">
          <Icon name="texto" size={16} />
          <span className={`card-title ${f.titulo ? '' : 'is-empty'}`}>{f.titulo || 'Sin título'}</span>
        </span>
        <span className="card-foot"><EstadoChip estado={f.estado} />{extra}</span>
      </span>
    </button>
  );
}

/** Última tarjeta de la galería, para crear una nueva. */
export function TarjetaNueva({ texto, onClick }: { texto: string; onClick: () => void }) {
  return <button className="card card-nueva" onClick={onClick}><Icon name="plus" size={16} />{texto}</button>;
}
