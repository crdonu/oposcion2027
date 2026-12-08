// Diálogo de Planificación con uno o varios pasos fechados de la misma ficha, abiertos para editarlos.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FichaKind } from '../../domain/entities';
import { nombreFicha } from '../../domain/rules';
import { useStore } from '../state/AppStore';
import { PasoItem } from './PasoItem';

const RUTA: Record<FichaKind, string> = { tema: '/temario', caso: '/casos', apartado: '/programacion', unidad: '/programacion' };
const IR_A: Record<FichaKind, string> = { tema: 'Ir al tema', caso: 'Ir al caso', apartado: 'Ir al apartado', unidad: 'Ir a la unidad' };

export function PasoDialog({ fichaId, pasoIds, onClose }: { fichaId: string; pasoIds: string[]; onClose: () => void }) {
  const { data } = useStore();
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set(pasoIds.length === 1 ? pasoIds : []));

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  const ficha = data.fichas.find((f) => f.id === fichaId);
  const pasos = ficha ? ficha.pasos.filter((p) => pasoIds.includes(p.id)) : [];
  // Si se han borrado todos los pasos, el diálogo ya no tiene sentido.
  useEffect(() => { if (!pasos.length) onClose(); }, [pasos.length, onClose]);
  if (!ficha) return null;

  const alternar = (id: string) => setAbiertos((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  return (
    <dialog ref={ref} className="dialog dialog-wide" onClose={onClose} onCancel={onClose}>
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); onClose(); }}>
        <div className="paso-dialog-head">
          <h2>{nombreFicha(ficha)}</h2>
          <button type="button" className="link-btn" onClick={() => { onClose(); navigate(`${RUTA[ficha.kind]}?ficha=${encodeURIComponent(ficha.id)}`); }}>
            {IR_A[ficha.kind]}
          </button>
        </div>
        <div className="paso-dialog-list">
          {pasos.map((p) => (
            <PasoItem key={p.id} fichaId={ficha.id} paso={p} abierto={abiertos.has(p.id)}
              onToggle={pasos.length > 1 ? () => alternar(p.id) : undefined} borrable={false} />
          ))}
        </div>
        <div className="dialog-actions">
          <span className="grow" />
          <button type="submit" className="btn primary">Cerrar</button>
        </div>
      </form>
    </dialog>
  );
}
