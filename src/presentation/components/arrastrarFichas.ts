// Arrastrar una tarjeta de ficha y soltarla delante o detrás de otra del mismo tipo para cambiarla de sitio.
import { useState, type DragEvent } from 'react';
import type { Ficha } from '../../domain/entities';
import * as uc from '../../application/useCases';
import { useStore } from '../state/AppStore';

// Tipo propio para que la tarjeta no se pueda soltar como texto en un campo.
const TIPO = 'application/x-ficha';

// La ficha que se está arrastrando, compartida entre cuadrículas (apartados y unidades) para no mezclar tipos.
let arrastrada: Ficha | null = null;

/** Si el ratón está en la mitad derecha de la tarjeta, se suelta detrás; si no, delante. */
const esDespues = (e: DragEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX > r.left + r.width / 2;
};

export function useArrastrarFichas() {
  const { run } = useStore();
  const [origen, setOrigen] = useState<string | null>(null);
  const [destino, setDestino] = useState<{ id: string; despues: boolean } | null>(null);

  const sePuedeSoltar = (f: Ficha) => !!arrastrada && arrastrada.kind === f.kind && arrastrada.id !== f.id;

  const props = (f: Ficha) => ({
    draggable: true,
    onDragStart: (e: DragEvent<HTMLElement>) => {
      arrastrada = f;
      setOrigen(f.id);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData(TIPO, f.id);
    },
    onDragEnd: () => {
      arrastrada = null;
      setOrigen(null);
      setDestino(null);
    },
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!sePuedeSoltar(f)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const despues = esDespues(e);
      if (destino?.id !== f.id || destino.despues !== despues) setDestino({ id: f.id, despues });
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (destino?.id === f.id && !e.currentTarget.contains(e.relatedTarget as Node | null)) setDestino(null);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      const a = arrastrada;
      if (a && sePuedeSoltar(f)) {
        const despues = esDespues(e);
        run((d) => uc.moverFichaJuntoA(d, a.id, f.id, despues));
      }
      setDestino(null);
    },
  });

  /** Clases de la tarjeta mientras se arrastra: la que se mueve y la línea donde caería. */
  const clase = (f: Ficha) => {
    if (origen === f.id) return 'is-dragging';
    if (destino?.id === f.id) return destino.despues ? 'drop-despues' : 'drop-antes';
    return '';
  };

  return { props, clase };
}
