// Elegir a qué ficha mover un paso, una nota o un enlace.
import { useEffect, useRef, useState } from 'react';
import type { Ficha } from '../../domain/entities';
import { fichasDe, nombreFicha } from '../../domain/rules';
import { useStore } from '../state/AppStore';

export function MoverDialog({ que, desde, onMover, onClose }: { que: string; desde: Ficha; onMover: (hastaId: string) => void; onClose: () => void }) {
  const { data } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const opciones = fichasDe(data, desde.kind).filter((f) => f.id !== desde.id);
  const [hasta, setHasta] = useState(opciones[0]?.id ?? '');
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} onCancel={onClose}>
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); if (hasta) { onMover(hasta); onClose(); } }}>
        <h2>Mover {que}</h2>
        <p className="small muted">Desde «{nombreFicha(desde)}».</p>
        <label className="field"><span>¿A dónde?</span>
          <select value={hasta} onChange={(e) => setHasta(e.target.value)} autoFocus>
            {opciones.map((f) => <option key={f.id} value={f.id}>{nombreFicha(f)}{f.fueraDeIndice ? ' (sin colocar)' : ''}</option>)}
          </select>
        </label>
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn primary" disabled={!hasta}>Mover</button>
        </div>
      </form>
    </dialog>
  );
}
