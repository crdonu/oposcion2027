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
import { PaginaPanel } from './NormativaPage';
import { Icon } from '../components/Icons';
import { MenuMas } from '../components/Menu';
import { PageHeader, ProgressSummary } from '../components/ui';
import { IndiceDialog } from '../components/IndiceDialog';
import { aplicarIndice } from '../../application/editarIndice';
import { copiaPrevia } from '../../infrastructure/CopiaPrevia';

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

/** «Consulta»: Requisitos y Documentos, fijos, y las páginas propias (texto libre y enlaces) que se van añadiendo. */
function Consulta({ abierta, onAbrir, onNueva }: { abierta?: string; onAbrir: (id: string) => void; onNueva: () => void }) {
  const { data, run } = useStore();
  const enlaces = data.consulta ?? [];
  const paginas = data.normativa.filter((p) => p.seccion === 'consulta').sort((a, b) => a.orden - b.orden);

  return (
    <aside className="libro-accesos" aria-label="Consulta">
      <h2 className="seccion-titulo">Consulta</h2>
      <Link className="consulta-link" to="/programacion/requisitos"><Icon name="lista" size={18} /><span>Requisitos</span></Link>
      <Link className="consulta-link" to="/programacion/documentos"><Icon name="libros" size={18} /><span>Documentos</span></Link>
      {paginas.map((p) => (
        <button key={p.id} type="button" className={`consulta-link ${p.id === abierta ? 'is-on' : ''}`} onClick={() => onAbrir(p.id)}>
          <Icon name="texto" size={18} /><span className={p.titulo ? '' : 'is-empty'}>{p.titulo || 'Sin título'}</span>
        </button>
      ))}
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
      <button type="button" className="link-btn consulta-anadir" onClick={onNueva}>+ Añadir página</button>
    </aside>
  );
}

export function ProgramacionPage() {
  const { data, run } = useStore();
  const [selected, setSelected] = useFichaSeleccionada();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const filtrar = <T extends { estado: Estado }>(l: T[]) => (filtro === 'todos' ? l : l.filter((f) => f.estado === filtro));
  const todos = fichasDe(data, 'apartado');
  const apartados = todos.filter((f) => !f.fueraDeIndice);
  const sinColocar = todos.filter((f) => f.fueraDeIndice);
  const [editandoIndice, setEditandoIndice] = useState(false);
  const guardarIndice = (texto: string) => {
    copiaPrevia.guardar(data, 'el cambio de índice');
    run((d) => aplicarIndice(d, texto).data);
  };
  const unidades = fichasDe(data, 'unidad');
  const ficha = data.fichas.find((f) => f.id === selected);
  // Página de «Consulta» abierta (solo se ve un panel a la vez: o la ficha o la página).
  const [paginaId, setPaginaId] = useState<string | null>(null);
  const [recienCreada, setRecienCreada] = useState<string | null>(null);
  const pagina = !ficha ? data.normativa.find((p) => p.id === paginaId && p.seccion === 'consulta') : undefined;
  const abrirPagina = (id: string) => { setSelected(null); setPaginaId(id); };
  const seleccionar = (id: string) => { setPaginaId(null); setSelected(id); };
  const nuevaPagina = () => {
    const id = newId();
    run((d) => uc.crearPagina(d, id, 'consulta'));
    setRecienCreada(id);
    abrirPagina(id);
  };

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
        <span className="row gap-2">
          {kind === 'apartado' && <button className="btn" onClick={() => setEditandoIndice(true)}><Icon name="edit" size={15} />Editar índice</button>}
          <button className="btn primary" onClick={() => crear(kind)}><Icon name="plus" size={16} strokeWidth={2.2} />{nuevo}</button>
        </span>
      </div>
      <ProgressSummary p={progresoFichas(lista)} labels={plural} />
    </>
  );

  return (
    <div className={`with-panel ${ficha || pagina ? 'has-panel' : ''}`}>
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
            <ApartadosIndice apartados={filtrar(apartados)} selectedId={selected ?? undefined} onSelect={seleccionar}
              onNuevo={() => crear('apartado')} />
            {sinColocar.length > 0 && (
              <>
                <div className="seccion-cabecera">
                  <h2 className="seccion-titulo">Sin colocar</h2>
                </div>
                <p className="small muted">Apartados que ya no están en el índice, con todo lo que tenían. Abre cada uno, mueve sus pasos, notas y enlaces con «Mover a…» y, cuando esté vacío, bórralo.</p>
                <ApartadosIndice apartados={filtrar(sinColocar)} selectedId={selected ?? undefined} onSelect={seleccionar} />
              </>
            )}
            {seccion('Unidades de trabajo', 'unidad', unidades, ['Terminadas', 'En curso', 'Sin empezar'], 'Nueva UT')}
            <FichaGrid fichas={filtrar(unidades)} color={COLOR} selectedId={selected ?? undefined} onSelect={seleccionar}
              galeria nuevo={{ texto: 'Nueva UT', onClick: () => crear('unidad') }} />
          </div>

          {/* Consulta: lo que se quiere tener a mano mientras se escribe la programación */}
          <Consulta abierta={pagina?.id} onAbrir={abrirPagina} onNueva={nuevaPagina} />
        </div>
      </div>
      {ficha && <FichaPanel key={ficha.id} ficha={ficha} color={COLOR} onClose={() => setSelected(null)} />}
      {editandoIndice && <IndiceDialog onGuardar={guardarIndice} onClose={() => setEditandoIndice(false)} />}
      {pagina && <PaginaPanel key={pagina.id} pagina={pagina} editarAlAbrir={pagina.id === recienCreada} color={COLOR} icono="texto"
        onClose={() => { setPaginaId(null); setRecienCreada(null); }} />}
    </div>
  );
}
