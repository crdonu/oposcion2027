// Un paso de una ficha: cerrado ocupa una línea; abierto enseña todos sus campos.
// Se usa en la ficha (Programación, Temario…) y en el diálogo de Planificación.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { ESTADOS, ESTADO_PASO_LABEL, ORIGENES, ORIGEN_LABEL, type Estado, type OrigenPaso, type Paso } from '../../domain/entities';
import { estadoPaso } from '../../domain/rules';
import { shortDate, today } from '../../domain/dates';
import * as uc from '../../application/useCases';
import { useStore } from '../state/AppStore';
import { MenuMas } from './Menu';
import { Icon } from './Icons';
import { Checkbox } from './ui';
import { NotaRender } from './notaFormat';

// El editor se descarga solo cuando hace falta.
const NotaEditor = lazy(() => import('./NotaEditor'));

const ORIGEN_CORTO: Record<OrigenPaso, string> = {
  preparador: 'Preparador', orientaciones: 'Orientaciones', convocatoria: 'Convocatoria',
  criterios: 'Criterios 2025', normativa: 'Normativa', otras: 'Otras',
};

/** «comentario 12» → «com. 12»; lo demás, tal cual. */
const referenciaCorta = (r: string) => r.replace(/^comentario\s+/i, 'com. ');

/** Casilla del paso: vacía (pendiente), medio rellena (en curso) o marcada (hecho). */
export function PasoCheck({ estado, onChange }: { estado: Estado; onChange: (e: Estado) => void }) {
  const hecho = estado === 'terminado';
  return (
    <button type="button" className={`check ${hecho ? 'is-on' : ''} ${estado === 'en_curso' ? 'is-half' : ''}`} aria-pressed={hecho}
      aria-label={hecho ? 'Marcar como pendiente' : 'Marcar como hecho'} title={ESTADO_PASO_LABEL[estado]}
      onClick={(e) => { e.stopPropagation(); onChange(hecho ? 'sin_empezar' : 'terminado'); }}>
      <span className="check-box">{hecho && <Icon name="check" size={12} strokeWidth={3.4} color="#fff" />}</span>
    </button>
  );
}

/** Etiquetas pequeñas del paso cerrado; solo las que tienen dato. */
export function PasoEtiquetas({ paso }: { paso: Paso }) {
  const hecho = estadoPaso(paso) === 'terminado';
  const tarde = !!paso.fecha && !hecho && paso.fecha < today();
  return (
    <span className="paso-tags">
      {paso.origenes?.map((o) => <span key={o} className={`tag tag-${o}`}>{ORIGEN_CORTO[o]}</span>)}
      {paso.referencia && <span className="tag tag-ref" title={paso.referencia}>{referenciaCorta(paso.referencia)}</span>}
      {paso.fecha && <span className={`tag tag-fecha ${tarde ? 'is-late' : ''}`} title={tarde ? 'Atrasado' : undefined}>{shortDate(paso.fecha)}</span>}
      {paso.porComprobar && <span className="tag tag-warn">Sin comprobar</span>}
      {(paso.cita || paso.notas) && (
        <span className="tag-icon" title={[paso.cita && 'Tiene «Qué dice»', paso.notas && 'Tiene notas'].filter(Boolean).join(' · ')}>
          <Icon name="texto" size={14} />
        </span>
      )}
    </span>
  );
}

/** Texto del paso: una línea que se parte si no cabe (en el móvil se lee entero). */
function TextoPaso({ value, hecho, onChange }: { value: string; hecho: boolean; onChange: (texto: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const ajustar = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(ajustar);
  // Si cambia el ancho (ventana, panel a pantalla completa), vuelve a medir la altura.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let ancho = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== ancho) { ancho = el.clientWidth; ajustar(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <textarea ref={ref} rows={1} className={`inline-input paso-texto ${hecho ? 'is-done' : ''}`} value={value} aria-label="Paso"
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))} />
  );
}

/** Texto largo («Qué dice», «Notas»): se lee entero y se edita con el editor de notas. */
function TextoLargo({ valor, nombre, onGuardar }: { valor?: string; nombre: string; onGuardar: (texto: string) => void }) {
  const [edit, setEdit] = useState<string | null>(null);
  if (edit !== null) {
    return (
      <div className="nota-form">
        <Suspense fallback={<div className="nota-editor is-loading" />}>
          <NotaEditor value={edit} placeholder={nombre} autoFocus onChange={setEdit} />
        </Suspense>
        <span className="row gap-2">
          <button type="button" className="btn small-btn" onClick={() => { onGuardar(edit); setEdit(null); }}>Guardar</button>
          <button type="button" className="link-btn" onClick={() => setEdit(null)}>Cancelar</button>
        </span>
      </div>
    );
  }
  if (!valor) return <button type="button" className="link-btn paso-add" onClick={() => setEdit('')}>+ Añadir</button>;
  return (
    <div className="paso-largo">
      <NotaRender texto={valor} />
      <button type="button" className="icon-btn subtle" aria-label={`Editar ${nombre.toLowerCase()}`} title="Editar" onClick={() => setEdit(valor)}><Icon name="edit" size={15} /></button>
    </div>
  );
}

export function PasoItem({ fichaId, paso, abierto, onToggle, borrable = true, onMover }: {
  fichaId: string; paso: Paso; abierto: boolean; onToggle?: () => void; borrable?: boolean;
  /** Si se da, las opciones del paso van en un menú «⋯» con «Mover a…» y «Borrar». */
  onMover?: () => void;
}) {
  const { run } = useStore();
  const estado = estadoPaso(paso);
  const editar = (patch: Partial<Omit<Paso, 'id'>>) => run((d) => uc.editarPaso(d, fichaId, paso.id, patch));

  const borrar = () => {
    if ((paso.cita || paso.notas) && !confirm('Este paso tiene «Qué dice» o notas. ¿Borrarlo? No se puede deshacer.')) return;
    run((d) => uc.borrarPaso(d, fichaId, paso.id));
  };

  // Pulsar la fila fuera del texto y de los botones abre o cierra el paso.
  const onFila = (e: MouseEvent) => {
    if (!onToggle || (e.target as HTMLElement).closest('input, button, select, textarea, a')) return;
    onToggle();
  };

  const alternarOrigen = (o: OrigenPaso) => {
    const actuales = paso.origenes ?? [];
    editar({ origenes: actuales.includes(o) ? actuales.filter((x) => x !== o) : ORIGENES.filter((x) => x === o || actuales.includes(x)) });
  };

  return (
    <div className={`paso-item ${abierto ? 'is-open' : ''}`}>
      <div className={`paso ${onToggle ? 'is-clickable' : ''}`} onClick={onFila}>
        <PasoCheck estado={estado} onChange={(e) => editar({ estado: e })} />
        <span className="paso-main">
          <TextoPaso value={paso.texto} hecho={estado === 'terminado'} onChange={(texto) => editar({ texto })} />
          <PasoEtiquetas paso={paso} />
        </span>
        {onToggle && (
          <button type="button" className="icon-btn subtle paso-chevron" aria-expanded={abierto} aria-label={abierto ? 'Cerrar paso' : 'Abrir paso'} onClick={onToggle}>
            <Icon name="right" size={16} />
          </button>
        )}
        {onMover ? (
          <MenuMas label="Opciones del paso" opciones={[
            { label: 'Mover a…', onClick: onMover },
            ...(borrable ? [{ label: 'Borrar', onClick: borrar, danger: true }] : []),
          ]} />
        ) : borrable && <button type="button" className="icon-btn subtle" aria-label="Borrar paso" onClick={borrar}><Icon name="trash" size={16} /></button>}
      </div>

      {abierto && (
        <div className="paso-body">
          <span className="muted">Estado</span>
          <select className={`estado-select chip-${estado}`} value={estado} aria-label="Estado del paso"
            onChange={(e) => editar({ estado: e.target.value as Estado })}>
            {ESTADOS.map((s) => <option key={s} value={s}>{ESTADO_PASO_LABEL[s]}</option>)}
          </select>

          <span className="muted">Cuándo</span>
          <span className="row gap-2 wrap">
            <input type="date" className="paso-input" value={paso.fecha ?? ''} aria-label="Cuándo"
              onChange={(e) => editar({ fecha: e.target.value || undefined })} />
            {paso.fecha && <button type="button" className="link-btn" onClick={() => editar({ fecha: undefined })}>Quitar fecha</button>}
          </span>

          <span className="muted">Quién lo pide</span>
          <span className="origenes">
            {ORIGENES.map((o) => {
              const on = paso.origenes?.includes(o) ?? false;
              return (
                <button key={o} type="button" className={`origen-btn ${on ? `is-on tag-${o}` : ''}`} aria-pressed={on} onClick={() => alternarOrigen(o)}>
                  {ORIGEN_LABEL[o]}
                </button>
              );
            })}
          </span>

          <span className="muted">Referencia</span>
          <input className="paso-input" value={paso.referencia ?? ''} placeholder="comentario 12, pág. 22…" aria-label="Referencia"
            onChange={(e) => editar({ referencia: e.target.value })} />

          <span className="muted">Qué dice</span>
          <TextoLargo valor={paso.cita} nombre="Qué dice" onGuardar={(cita) => editar({ cita })} />

          <span className="muted">Notas</span>
          <TextoLargo valor={paso.notas} nombre="Notas" onGuardar={(notas) => editar({ notas })} />

          <span className="muted">Sin comprobar</span>
          <span className="row gap-2">
            <Checkbox checked={!!paso.porComprobar} label="Sin comprobar" onChange={(v) => editar({ porComprobar: v })} />
            <span className="small muted">Falta verificarlo en la norma o en el documento</span>
          </span>
        </div>
      )}
    </div>
  );
}
