// Enlaces de una ficha o página. Los marcados como «Mostrar aquí» se ven como imagen
// dentro de la página (archivos guardados en Drive); el resto, como enlace normal.
import { useState } from 'react';
import type { Enlace } from '../../domain/entities';
import { Icon } from './Icons';
import { MenuMas } from './Menu';

/** Id de un archivo de Drive a partir de su enlace (…/file/d/ID/…, …?id=ID). */
function driveId(url: string): string | null {
  const m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=|thumbnail\?(?:.*&)?id=)([\w-]{10,})/.exec(url)
    ?? /docs\.google\.com\/[^/]+\/d\/([\w-]{10,})/.exec(url);
  return m ? m[1] : null;
}

/** Dirección de la imagen que se muestra para un enlace. */
function imagenDe(url: string): string {
  const id = driveId(url);
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w2000` : url;
}

function Esquema({ e, onToggle, onBorrar, onMover }: { e: Enlace; onToggle: () => void; onBorrar: () => void; onMover?: () => void }) {
  const [error, setError] = useState(false);
  const [grande, setGrande] = useState(false);
  return (
    <figure className="esquema">
      {error ? (
        <div className="esquema-error">
          <p>No se puede mostrar este archivo.</p>
          <p className="small muted">En Drive, pulsa «Compartir» y elige «Cualquier persona con el enlace». Si es un PDF o un documento largo, pásalo a «Solo enlace».</p>
        </div>
      ) : (
        <button type="button" className="esquema-img" onClick={() => setGrande(true)} aria-label={`Ver ${e.titulo} en grande`}>
          <img src={imagenDe(e.url)} alt={e.titulo} loading="lazy" referrerPolicy="no-referrer" onError={() => setError(true)} />
        </button>
      )}
      <figcaption>
        <span className="esquema-nombre">{e.titulo}</span>
        <MenuMas label={`Opciones de ${e.titulo}`} opciones={[
          { label: 'Abrir en Drive', onClick: () => window.open(e.url, '_blank', 'noreferrer') },
          { label: 'Ver solo como enlace', onClick: onToggle },
          ...(onMover ? [{ label: 'Mover a…', onClick: onMover }] : []),
          { label: 'Quitar', onClick: onBorrar, danger: true },
        ]} />
      </figcaption>
      {grande && (
        <div className="lightbox" role="dialog" aria-label={e.titulo} onClick={() => setGrande(false)}>
          <img src={imagenDe(e.url)} alt={e.titulo} referrerPolicy="no-referrer" />
          <button type="button" className="icon-btn lightbox-close" aria-label="Cerrar"><Icon name="close" size={22} color="#fff" /></button>
        </div>
      )}
    </figure>
  );
}

/** Nombre de la web de un enlace («boe.es», «drive.google.com»). */
function web(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

export function EnlacesSection({ enlaces, onAdd, onToggle, onRemove, onMove, conIcono = false }: {
  enlaces: Enlace[];
  /** Si se da, cada enlace tiene «Mover a…» en su menú. */
  onMove?: (id: string) => void;
  conIcono?: boolean;
  onAdd: (titulo: string, url: string, mostrar: boolean) => void;
  onToggle: (id: string, mostrar: boolean) => void;
  onRemove: (id: string) => void;
}) {
  const [form, setForm] = useState({ titulo: '', url: '', mostrar: false });
  const [abierto, setAbierto] = useState(false);
  const esquemas = enlaces.filter((e) => e.mostrar);
  const normales = enlaces.filter((e) => !e.mostrar);

  const add = () => {
    let url = form.url.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    onAdd(form.titulo.trim() || (form.mostrar ? 'Archivo de Drive' : url), url, form.mostrar);
    setForm({ titulo: '', url: '', mostrar: false });
    setAbierto(false);
  };

  return (
    <>
      {esquemas.length > 0 && (
        <section className="ficha-section">
          <div className="esquemas">
            {esquemas.map((e) => (
              <Esquema key={e.id} e={e} onMover={onMove ? () => onMove(e.id) : undefined} onToggle={() => onToggle(e.id, false)} onBorrar={() => confirm('¿Quitarlo de aquí? (El archivo sigue en tu Drive.)') && onRemove(e.id)} />
            ))}
          </div>
        </section>
      )}
      <section className="ficha-section">
        <h3>{conIcono && <Icon name="link" size={17} />}Enlaces</h3>
        <div className="enlaces-lista">
        {normales.map((e) => (
          <div key={e.id} className="enlace">
            <Icon name="link" size={16} color="var(--muted)" />
            <a href={e.url} target="_blank" rel="noreferrer"><span className="enlace-nombre">{e.titulo}</span><span className="enlace-web">{web(e.url)}</span></a>
            <MenuMas label={`Opciones de ${e.titulo}`} opciones={[
              { label: 'Mostrar aquí', onClick: () => onToggle(e.id, true) },
              ...(onMove ? [{ label: 'Mover a…', onClick: () => onMove(e.id) }] : []),
              { label: 'Quitar', onClick: () => onRemove(e.id), danger: true },
            ]} />
          </div>
        ))}
        {!abierto && <button type="button" className="link-btn enlace-anadir" onClick={() => setAbierto(true)}>+ Añadir enlace</button>}
        </div>
        {abierto && (
        <form className="enlace-form" onSubmit={(ev) => { ev.preventDefault(); add(); }}>
          <input value={form.titulo} placeholder="Nombre" aria-label="Nombre del enlace" autoFocus
            onChange={(ev) => setForm((s) => ({ ...s, titulo: ev.target.value }))} />
          <input value={form.url} placeholder="Pega el enlace de Drive" aria-label="Dirección del enlace"
            onChange={(ev) => setForm((s) => ({ ...s, url: ev.target.value }))} />
          <label className="field-inline small">
            <input type="checkbox" checked={form.mostrar} onChange={(ev) => setForm((s) => ({ ...s, mostrar: ev.target.checked }))} />
            Mostrar aquí
          </label>
          <span className="row gap-2">
            <button className="btn small-btn" type="submit">Añadir</button>
            <button className="link-btn" type="button" onClick={() => { setAbierto(false); setForm({ titulo: '', url: '', mostrar: false }); }}>Cancelar</button>
          </span>
        </form>
        )}
      </section>
    </>
  );
}
