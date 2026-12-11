// «Editar índice»: la usuaria escribe o pega el índice y ve qué va a cambiar antes de guardarlo.
import { useEffect, useRef, useState } from 'react';
import { aplicarIndice, hayCambios, indiceComoTexto, type PlanIndice } from '../../application/editarIndice';
import { useStore } from '../state/AppStore';

function Lista({ titulo, items, nota }: { titulo: string; items: string[]; nota?: string }) {
  if (!items.length) return null;
  return (
    <div className="indice-grupo">
      <h3>{titulo} <span className="muted">({items.length})</span></h3>
      {nota && <p className="small muted">{nota}</p>}
      <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  );
}

export function IndiceDialog({ onGuardar, onClose }: { onGuardar: (texto: string) => void; onClose: () => void }) {
  const { data } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState(() => indiceComoTexto(data));
  const [plan, setPlan] = useState<PlanIndice | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <dialog ref={ref} className="dialog dialog-indice" onClose={onClose} onCancel={onClose}>
      {!plan ? (
        <form method="dialog" onSubmit={(e) => { e.preventDefault(); setPlan(aplicarIndice(data, texto).plan); }}>
          <h2>Editar índice</h2>
          <p className="small muted">Una línea por apartado, empezando por su número: «3.6.1 Contenidos del módulo y temporalización». Puedes pegar el índice entero. Las líneas sin número (como «UT1») no cuentan. «General» no se toca.</p>
          <textarea className="indice-texto" value={texto} rows={18} spellCheck={false} aria-label="Índice" onChange={(e) => setTexto(e.target.value)} />
          <div className="dialog-actions">
            <span className="grow" />
            <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn primary">Ver los cambios</button>
          </div>
        </form>
      ) : (
        <form method="dialog" onSubmit={(e) => { e.preventDefault(); onGuardar(texto); onClose(); }}>
          <h2>{hayCambios(plan) ? 'Así quedará' : 'El índice ya está así'}</h2>
          <div className="indice-plan">
            <Lista titulo="Se renombran o cambian de número" items={plan.cambios.map((c) => `${c.antes}  →  ${c.despues}`)} nota="Conservan sus pasos, notas, enlaces y tareas." />
            <Lista titulo="Apartados nuevos (vacíos)" items={plan.nuevos} />
            <Lista titulo="Pasan a «Sin colocar»" items={plan.sinColocar} nota="Ya no están en el índice. No se borra nada: los verás al final, con todo su contenido, para que muevas lo que quieras." />
            <Lista titulo="Se quitan porque estaban vacíos" items={plan.borrados} />
            <Lista titulo="Líneas que no se usan (no empiezan por un número)" items={plan.ignoradas} />
            <Lista titulo="Números repetidos (solo cuenta la primera vez)" items={plan.repetidos} />
            {plan.mantienen > 0 && <p className="small muted">{plan.mantienen} apartados se quedan igual.</p>}
          </div>
          {hayCambios(plan) && <p className="small muted">Antes de guardar se hace una copia; puedes deshacerlo desde Ajustes.</p>}
          <div className="dialog-actions">
            <button type="button" className="link-btn" onClick={() => setPlan(null)}>‹ Volver a editar</button>
            <span className="grow" />
            <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
            {hayCambios(plan) && <button type="submit" className="btn primary">Guardar índice</button>}
          </div>
        </form>
      )}
    </dialog>
  );
}
