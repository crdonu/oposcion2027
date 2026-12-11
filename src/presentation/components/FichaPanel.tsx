// Ficha de detalle: se abre a la derecha y puede ponerse a pantalla completa.
import { lazy, Suspense, useState, type CSSProperties } from 'react';
import { ESTADOS, ESTADO_LABEL, FICHA_PREFIX, etiquetaNumero, type Estado, type Ficha, type FichaKind } from '../../domain/entities';
import { estadoPaso, progresoPasos } from '../../domain/rules';
import * as uc from '../../application/useCases';
import { useStore } from '../state/AppStore';
import { Icon } from './Icons';
import { NotaRender } from './notaFormat';
import { EnlacesSection } from './Enlaces';
import { PasoItem } from './PasoItem';
import { MoverDialog } from './MoverDialog';
import { claveTitulo } from '../../application/editarIndice';

// El editor se descarga solo cuando hace falta.
const NotaEditor = lazy(() => import('./NotaEditor'));

function fecha(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

// «Ocultar hechos» vale para todas las fichas mientras dura la sesión.
const KEY_OCULTAR = 'pasos-ocultar-hechos';
const leerOcultar = () => { try { return sessionStorage.getItem(KEY_OCULTAR) === '1'; } catch { return false; } };

/** Página de la app a la que pertenece cada clase de ficha, para la ruta de arriba. */
const SECCION: Record<FichaKind, string> = { tema: 'Temario', caso: 'Casos prácticos', apartado: 'Programación', unidad: 'Programación' };

/** Anillo con el porcentaje de pasos hechos. */
function Anillo({ hechos, total }: { hechos: number; total: number }) {
  const r = 18;
  const largo = 2 * Math.PI * r;
  const pct = total ? Math.round((hechos / total) * 100) : 0;
  return (
    <svg className="anillo" width="46" height="46" viewBox="0 0 46 46" role="img" aria-label={`${pct} % de los pasos hechos`}>
      <circle cx="23" cy="23" r={r} fill="none" stroke="var(--border-soft)" strokeWidth="5" />
      {pct > 0 && <circle cx="23" cy="23" r={r} fill="none" stroke="var(--done)" strokeWidth="5" strokeLinecap="round"
        strokeDasharray={`${(largo * pct) / 100} ${largo}`} transform="rotate(-90 23 23)" />}
      <text x="23" y="27" textAnchor="middle">{pct}%</text>
    </svg>
  );
}

/** Cabecera de la ficha: «Apartado B.3.1», «Tema 13»… */
const cabecera = (f: Ficha) => (f.kind === 'apartado' ? `Apartado ${f.codigo?.trim() || f.numero}` : etiquetaNumero(f.kind, f.numero));

export function FichaPanel({ ficha, color, onClose }: { ficha: Ficha; color: string; onClose: () => void }) {
  const { run } = useStore();
  const [full, setFull] = useState(false);
  const [nuevoPaso, setNuevoPaso] = useState('');
  const [nuevaNota, setNuevaNota] = useState('');
  const [notaAbierta, setNotaAbierta] = useState(false);
  const [editNota, setEditNota] = useState<{ id: string; texto: string } | null>(null);
  const [mover, setMover] = useState<{ lista: 'pasos' | 'notas' | 'enlaces'; id: string; que: string } | null>(null);
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set());
  const [ocultarHechos, setOcultarHechos] = useState(leerOcultar);
  // Al añadir un paso se abre solo, para ver sus opciones (quién lo pide, cuándo, referencia…).
  const [pasosAntes, setPasosAntes] = useState<Set<string> | null>(null);
  const pp = progresoPasos(ficha);
  if (pasosAntes) {
    const nuevo = ficha.pasos.find((p) => !pasosAntes.has(p.id));
    if (nuevo) {
      setPasosAntes(null);
      setAbiertos((s) => new Set(s).add(nuevo.id));
    }
  }
  const id = ficha.id;
  const esApartado = ficha.kind === 'apartado';
  const pasosVisibles = ocultarHechos ? ficha.pasos.filter((p) => estadoPaso(p) !== 'terminado') : ficha.pasos;
  const ocultos = ficha.pasos.length - pasosVisibles.length;

  const alternarPaso = (pid: string) => setAbiertos((s) => {
    const n = new Set(s);
    if (n.has(pid)) n.delete(pid); else n.add(pid);
    return n;
  });
  const cambiarOcultar = (v: boolean) => {
    setOcultarHechos(v);
    try { sessionStorage.setItem(KEY_OCULTAR, v ? '1' : '0'); } catch { /* nada */ }
  };

  const addPaso = () => {
    if (!nuevoPaso.trim()) return;
    setPasosAntes(new Set(ficha.pasos.map((p) => p.id)));
    run((d) => uc.anadirPaso(d, id, nuevoPaso.trim()));
    setNuevoPaso('');
  };
  const addNota = () => {
    if (!nuevaNota.trim()) return;
    run((d) => uc.anadirNota(d, id, nuevaNota.trim()));
    setNuevaNota('');
    setNotaAbierta(false);
  };
  const borrar = () => {
    if (confirm(`¿Borrar ${ficha.kind === 'unidad' ? 'la' : 'el'} ${cabecera(ficha).replace(/^\S+/, (p) => p.toLowerCase())}? No se puede deshacer.`)) {
      run((d) => uc.borrarFicha(d, id));
      onClose();
    }
  };
  const irAUnidades = () => {
    onClose();
    setTimeout(() => document.getElementById('unidades')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  return (
    <aside className={`ficha ficha-pagina ${full ? 'is-full' : ''}`} aria-label={`Ficha de ${cabecera(ficha)}`} style={{ '--ficha-color': color } as CSSProperties}>
      <div className="ficha-top is-portada">
        <span className="ficha-ruta">{SECCION[ficha.kind]} › {cabecera(ficha)}</span>
        <span className="row gap-2">
          <button className="icon-btn" aria-label="Mover antes" title="Mover antes" onClick={() => run((d) => uc.moverFicha(d, id, -1))}><Icon name="up" /></button>
          <button className="icon-btn" aria-label="Mover después" title="Mover después" onClick={() => run((d) => uc.moverFicha(d, id, 1))}><Icon name="down" /></button>
          <button className="icon-btn" aria-label={full ? 'Reducir' : 'Pantalla completa'} title={full ? 'Reducir' : 'Pantalla completa'} onClick={() => setFull((f) => !f)}>
            <Icon name={full ? 'collapse' : 'expand'} />
          </button>
          <button className="icon-btn" aria-label="Cerrar ficha" onClick={onClose}><Icon name="close" /></button>
        </span>
      </div>
      <div className="ficha-portada">
        <label className="ficha-icono" title={esApartado ? 'Portada: lo que sale en la tarjeta' : 'Número'}>
          {esApartado ? (
            <input value={ficha.codigo ?? ''} placeholder={String(ficha.numero)} aria-label="Portada"
              onChange={(e) => run((d) => uc.editarFicha(d, id, { codigo: e.target.value || undefined }))} />
          ) : (
            <>
              <span>{FICHA_PREFIX[ficha.kind]}</span>
              <input type="number" min={0} value={ficha.numero} aria-label="Número"
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (e.target.value !== '' && Number.isInteger(n) && n >= 0) run((d) => uc.editarFicha(d, id, { numero: n }));
                }} />
            </>
          )}
        </label>
      </div>
      <div className="ficha-body">
        <textarea rows={1} className="ficha-title" value={ficha.titulo} placeholder="Escribe el título"
          aria-label="Título" onChange={(e) => run((d) => uc.editarFicha(d, id, { titulo: e.target.value }))} />

        <div className="ficha-resumen">
          <Anillo hechos={pp.hechos} total={pp.total} />
          <span className="ficha-resumen-texto">
            <span>{pp.total ? `${pp.hechos} de ${pp.total} pasos hechos` : 'Sin pasos todavía'}</span>
            <span className="small muted">{pp.total ? (pp.total - pp.hechos ? `Faltan ${pp.total - pp.hechos}` : 'Todo hecho') : 'Añade el primero abajo'}</span>
          </span>
          <select className={`estado-select chip-${ficha.estado}`} value={ficha.estado} aria-label="Estado"
            onChange={(e) => run((d) => uc.cambiarEstado(d, id, e.target.value as Estado))}>
            {ESTADOS.map((s) => <option key={s} value={s}>{ESTADO_LABEL[s]}</option>)}
          </select>
        </div>

        {esApartado && /\bunidades\b/.test(claveTitulo(ficha.titulo)) && (
          <p className="small ficha-aviso">
            Cada unidad de trabajo (UT0, UT1…) tiene su propia ficha en «Unidades de trabajo».{' '}
            <button type="button" className="link-btn" onClick={irAUnidades}>Ir a las unidades</button>
          </p>
        )}

        <section className="ficha-section">
          <div className="pasos-head">
            <h3><Icon name="lista" size={17} />Pasos{pp.total > 0 && <span className="ficha-cuenta">{pp.hechos}/{pp.total}</span>}</h3>
            {ficha.pasos.length > 0 && (
              <label className="field-inline small muted">
                <input type="checkbox" checked={ocultarHechos} onChange={(e) => cambiarOcultar(e.target.checked)} />
                Ocultar hechos{ocultarHechos && ocultos > 0 ? ` (${ocultos})` : ''}
              </label>
            )}
          </div>
          {pasosVisibles.map((p) => (
            <PasoItem key={p.id} fichaId={id} paso={p} abierto={abiertos.has(p.id)} onToggle={() => alternarPaso(p.id)}
              onMover={() => setMover({ lista: 'pasos', id: p.id, que: 'el paso' })} />
          ))}
          <form className="add-row" onSubmit={(e) => { e.preventDefault(); addPaso(); }}>
            <input value={nuevoPaso} placeholder="+ Añadir paso" aria-label="Nuevo paso" onChange={(e) => setNuevoPaso(e.target.value)} />
          </form>
        </section>

        <EnlacesSection conIcono enlaces={ficha.enlaces}
          onAdd={(titulo, url, mostrar) => run((d) => uc.anadirEnlace(d, id, titulo, url, mostrar))}
          onToggle={(eid, mostrar) => run((d) => uc.editarEnlace(d, id, eid, { mostrar }))}
          onRemove={(eid) => run((d) => uc.borrarEnlace(d, id, eid))}
          onMove={(eid) => setMover({ lista: 'enlaces', id: eid, que: 'el enlace' })} />

        <section className="ficha-section">
          <h3><Icon name="texto" size={17} />Notas</h3>
          {[...ficha.notas].sort((a, b) => a.creada.localeCompare(b.creada)).map((n) => (
            <div key={n.id} className="nota">
              <div className="nota-head">
                <span className="small muted">{fecha(n.creada)}{n.editada ? ' · editada' : ''}</span>
                <span className="row">
                  <button className="icon-btn subtle" aria-label="Mover nota a otro sitio" title="Mover a…" onClick={() => setMover({ lista: 'notas', id: n.id, que: 'la nota' })}><Icon name="right" size={15} /></button>
                  <button className="icon-btn subtle" aria-label="Editar nota" onClick={() => setEditNota({ id: n.id, texto: n.texto })}><Icon name="edit" size={15} /></button>
                  <button className="icon-btn subtle" aria-label="Borrar nota" onClick={() => confirm('¿Borrar esta nota?') && run((d) => uc.borrarNota(d, id, n.id))}><Icon name="trash" size={15} /></button>
                </span>
              </div>
              {editNota?.id === n.id ? (
                <form onSubmit={(e) => { e.preventDefault(); run((d) => uc.editarNota(d, id, n.id, editNota.texto)); setEditNota(null); }}>
                  <Suspense fallback={<div className="nota-editor is-loading" />}>
                    <NotaEditor value={editNota.texto} placeholder="Editar nota" autoFocus onChange={(texto) => setEditNota({ id: n.id, texto })} />
                  </Suspense>
                  <span className="row gap-2"><button className="btn" type="submit">Guardar</button><button className="btn ghost" type="button" onClick={() => setEditNota(null)}>Cancelar</button></span>
                </form>
              ) : <NotaRender texto={n.texto} />}
            </div>
          ))}
          {!notaAbierta ? (
            <button type="button" className="link-btn" onClick={() => setNotaAbierta(true)}>+ Añadir nota</button>
          ) : (
            <form className="nota-form nota-form-bottom" onSubmit={(e) => { e.preventDefault(); addNota(); }}>
              <Suspense fallback={<div className="nota-editor is-loading" />}>
                <NotaEditor value="" placeholder="Escribe una nota" autoFocus onChange={setNuevaNota} />
              </Suspense>
              <span className="row gap-2">
                <button className="btn small-btn" type="submit">Añadir</button>
                <button className="link-btn" type="button" onClick={() => { setNotaAbierta(false); setNuevaNota(''); }}>Cancelar</button>
              </span>
            </form>
          )}
        </section>

        {mover && (
          <MoverDialog que={mover.que} desde={ficha} onClose={() => setMover(null)}
            onMover={(hasta) => run((d) => uc.moverElemento(d, mover.lista, id, mover.id, hasta))} />
        )}

        <div className="ficha-pie">
          <button className="link-btn link-danger" onClick={borrar}><Icon name="trash" size={14} />Borrar {ficha.kind === 'unidad' ? 'UT' : FICHA_PREFIX[ficha.kind].toLowerCase()}</button>
        </div>
      </div>
    </aside>
  );
}
