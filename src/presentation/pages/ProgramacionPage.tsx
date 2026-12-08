import { Link } from 'react-router-dom';
import type { FichaKind } from '../../domain/entities';
import { fichasDe, progresoFichas } from '../../domain/rules';
import * as uc from '../../application/useCases';
import { newId } from '../../application/ids';
import { useStore } from '../state/AppStore';
import { useFichaSeleccionada } from '../state/useFichaSeleccionada';
import { ApartadosIndice } from '../components/ApartadosIndice';
import { FichaGrid } from '../components/FichaGrid';
import { FichaPanel } from '../components/FichaPanel';
import { Icon } from '../components/Icons';
import { PageHeader, ProgressBar } from '../components/ui';

const COLOR = 'var(--c-prog)';

export function ProgramacionPage() {
  const { data, run } = useStore();
  const [selected, setSelected] = useFichaSeleccionada();
  const apartados = fichasDe(data, 'apartado');
  const unidades = fichasDe(data, 'unidad');
  const ficha = data.fichas.find((f) => f.id === selected);

  const crear = (kind: FichaKind) => {
    const id = newId();
    run((d) => uc.crearFicha(d, kind, id).data);
    setSelected(id);
  };

  const seccion = (label: string, kind: FichaKind, lista: typeof apartados, plural: [string, string, string]) => {
    const p = progresoFichas(lista);
    return (
      <>
        <h2 className="libro-banda" id={kind === 'unidad' ? 'unidades' : undefined}>{label}</h2>
        <div className="libro-barra">
          <span className="libro-progreso">
            <ProgressBar value={p.terminado} secondary={p.en_curso} total={p.total} height={8} />
            <span className="libro-vista">{p.terminado} {plural[0]} · {p.en_curso} {plural[1]} · {p.sin_empezar} {plural[2]}</span>
          </span>
          <button className="btn primary small-btn" onClick={() => crear(kind)}>Nuevo</button>
        </div>
      </>
    );
  };

  return (
    <div className={`with-panel ${ficha ? 'has-panel' : ''}`}>
      <div className="page libro">
        <PageHeader icon="programacion" color={COLOR} title="Programación" />
        <div className="libro-columnas">
          <div className="libro-principal">
            {seccion('Apartados del documento', 'apartado', apartados, ['terminados', 'en curso', 'sin empezar'])}
            <ApartadosIndice apartados={apartados} selectedId={selected ?? undefined} onSelect={setSelected}
              onNuevo={() => crear('apartado')} />
            {seccion('Unidades didácticas', 'unidad', unidades, ['terminadas', 'en curso', 'sin empezar'])}
            <FichaGrid fichas={unidades} color={COLOR} selectedId={selected ?? undefined} onSelect={setSelected}
              galeria nuevo={{ texto: 'Nueva unidad', onClick: () => crear('unidad') }} />
          </div>

          {/* Consulta: lo que se quiere tener a mano mientras se escribe la programación */}
          <aside className="libro-accesos" aria-label="Consulta">
            <h2 className="libro-banda">Consulta</h2>
            <Link to="/programacion/requisitos"><Icon name="lista" size={18} /><span>Requisitos</span></Link>
            <Link to="/programacion/documentos"><Icon name="libros" size={18} /><span>Documentos</span></Link>
          </aside>
        </div>
      </div>
      {ficha && <FichaPanel key={ficha.id} ficha={ficha} color={COLOR} onClose={() => setSelected(null)} />}
    </div>
  );
}
