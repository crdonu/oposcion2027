import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Estado, FichaKind } from '../../domain/entities';
import { fichasDe, progresoFichas } from '../../domain/rules';
import * as uc from '../../application/useCases';
import { newId } from '../../application/ids';
import { useStore } from '../state/AppStore';
import { useFichaSeleccionada } from '../state/useFichaSeleccionada';
import { ApartadosIndice } from '../components/ApartadosIndice';
import { FichaGrid } from '../components/FichaGrid';
import { FichaPanel } from '../components/FichaPanel';
import { Icon } from '../components/Icons';
import { MenuMas } from '../components/Menu';
import { PageHeader, ProgressSummary } from '../components/ui';

const COLOR = 'var(--c-prog)';

type Filtro = 'todos' | Estado;
const FILTROS: Array<[Filtro, string]> = [['todos', 'Todos'], ['sin_empezar', 'Sin empezar'], ['en_curso', 'En curso'], ['terminado', 'Terminados']];

/** Si el enlace es de esta misma app («…/oposcion2027/#/normativa» o «#/normativa»), la ruta interna; si no, null. */
function rutaInterna(url: string): string | null {
  const base = window.location.origin + window.location.pathname;
  if (url.startsWith('#/')) return url.slice(1);
  if (url.startsWith(base)) {
    const m = /#(\/.*)$/.exec(url);
    return m ? m[1] : '/';
  }
  return null;
}

/** Lista de «Consulta»: Requisitos y Documentos, fijos, y los enlaces que se van añadiendo. */
function Consulta() {
  const { data, run } = useStore();
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState({ titulo: '', url: '' });
  const enlaces = data.consulta ?? [];

  const cerrar = () => { setAbierto(false); setForm({ titulo: '', url: '' }); };
  const anadir = () => {
    let url = form.url.trim();
    if (!url) return;
    if (!url.startsWith('#/') && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    run((d) => uc.anadirConsulta(d, form.titulo.trim() || url, url));
    cerrar();
  };

  return (
    <aside className="libro-accesos" aria-label="Consulta">
      <h2 className="seccion-titulo">Consulta</h2>
      <Link className="consulta-link" to="/programacion/requisitos"><Icon name="lista" size={18} /><span>Requisitos</span></Link>
      <Link className="consulta-link" to="/programacion/documentos"><Icon name="libros" size={18} /><span>Documentos</span></Link>
      {enlaces.map((e, i) => {
        const ruta = rutaInterna(e.url);
        return (
          <div key={e.id} className="consulta-item">
            {ruta
              ? <Link className="consulta-link" to={ruta}><Icon name="link" size={18} /><span>{e.titulo}</span></Link>
              : <a className="consulta-link" href={e.url} target="_blank" rel="noreferrer"><Icon name="link" size={18} /><span>{e.titulo}</span></a>}
            <MenuMas label={`Opciones de ${e.titulo}`} opciones={[
              ...(i > 0 ? [{ label: 'Subir', onClick: () => run((d) => uc.moverConsulta(d, e.id, -1)) }] : []),
              ...(i < enlaces.length - 1 ? [{ label: 'Bajar', onClick: () => run((d) => uc.moverConsulta(d, e.id, 1)) }] : []),
              { label: 'Quitar', onClick: () => confirm(`¿Quitar «${e.titulo}» de Consulta?`) && run((d) => uc.borrarConsulta(d, e.id)), danger: true },
            ]} />
          </div>
        );
      })}
      {!abierto ? (
        <button type="button" className="link-btn consulta-anadir" onClick={() => setAbierto(true)}>+ Añadir</button>
      ) : (
        <form className="consulta-form" onSubmit={(ev) => { ev.preventDefault(); anadir(); }}>
          <input value={form.titulo} placeholder="Nombre" aria-label="Nombre" autoFocus
            onChange={(ev) => setForm((s) => ({ ...s, titulo: ev.target.value }))} />
          <input value={form.url} placeholder="Pega el enlace" aria-label="Enlace"
            onChange={(ev) => setForm((s) => ({ ...s, url: ev.target.value }))} />
          <span className="row gap-2">
            <button className="btn small-btn" type="submit">Añadir</button>
            <button className="link-btn" type="button" onClick={cerrar}>Cancelar</button>
          </span>
        </form>
      )}
    </aside>
  );
}

export function ProgramacionPage() {
  const { data, run } = useStore();
  const [selected, setSelected] = useFichaSeleccionada();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const filtrar = <T extends { estado: Estado }>(l: T[]) => (filtro === 'todos' ? l : l.filter((f) => f.estado === filtro));
  const apartados = fichasDe(data, 'apartado');
  const unidades = fichasDe(data, 'unidad');
  const ficha = data.fichas.find((f) => f.id === selected);

  const crear = (kind: FichaKind) => {
    const id = newId();
    run((d) => uc.crearFicha(d, kind, id).data);
    setFiltro('todos');
    setSelected(id);
  };

  const seccion = (label: string, kind: FichaKind, lista: typeof apartados, plural: [string, string, string], nuevo: string) => (
    <>
      <div className="seccion-cabecera" id={kind === 'unidad' ? 'unidades' : undefined}>
        <h2 className="seccion-titulo">{label}</h2>
        <button className="btn primary" onClick={() => crear(kind)}><Icon name="plus" size={16} strokeWidth={2.2} />{nuevo}</button>
      </div>
      <ProgressSummary p={progresoFichas(lista)} labels={plural} />
    </>
  );

  return (
    <div className={`with-panel ${ficha ? 'has-panel' : ''}`}>
      <div className="page libro">
        <PageHeader icon="programacion" color={COLOR} title="Programación" />
        <div className="libro-columnas">
          <div className="libro-principal">
            {seccion('Apartados del documento', 'apartado', apartados, ['Terminados', 'En curso', 'Sin empezar'], 'Nuevo apartado')}
            <div className="pills">
              {FILTROS.map(([v, l]) => (
                <button key={v} className={`pill ${filtro === v ? 'is-on' : ''}`} onClick={() => setFiltro(v)}>{l}</button>
              ))}
            </div>
            <ApartadosIndice apartados={filtrar(apartados)} selectedId={selected ?? undefined} onSelect={setSelected}
              onNuevo={() => crear('apartado')} />
            {seccion('Unidades didácticas', 'unidad', unidades, ['Terminadas', 'En curso', 'Sin empezar'], 'Nueva unidad')}
            <FichaGrid fichas={filtrar(unidades)} color={COLOR} selectedId={selected ?? undefined} onSelect={setSelected}
              galeria nuevo={{ texto: 'Nueva unidad', onClick: () => crear('unidad') }} />
          </div>

          {/* Consulta: lo que se quiere tener a mano mientras se escribe la programación */}
          <Consulta />
        </div>
      </div>
      {ficha && <FichaPanel key={ficha.id} ficha={ficha} color={COLOR} onClose={() => setSelected(null)} />}
    </div>
  );
}
