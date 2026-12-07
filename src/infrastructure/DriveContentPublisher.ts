// Guarda el contenido de la app como documento de Google en el Drive de la usuaria.
// Usa Google Identity Services con el permiso «drive.file»: la app solo ve y toca
// los archivos que ella misma crea, no el resto del Drive.
import type { ContentPublisher } from '../application/ports';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const TOKEN_KEY = 'oposicion-app:drive-token';
const FILE_KEY = 'oposicion-app:drive-file';
const NOMBRE = 'Oposición – contenido de la app';
const MARCA = { oposicionApp: 'contenido' };

interface TokenGuardado { token: string; caduca: number }
interface TokenResponse { access_token?: string; expires_in?: number; error?: string }
interface TokenClient { requestAccessToken(o?: { prompt?: string }): void }
interface GoogleOAuth2 { initTokenClient(c: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string }) => void }): TokenClient }
declare global { interface Window { google?: { accounts?: { oauth2?: GoogleOAuth2 } } } }

function leer<T>(k: string): T | null {
  try { const r = localStorage.getItem(k); return r ? JSON.parse(r) as T : null; } catch { return null; }
}
function guardar(k: string, v: unknown): void {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* nada */ }
}

let gisPromesa: Promise<GoogleOAuth2> | null = null;
function cargarGis(): Promise<GoogleOAuth2> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  gisPromesa ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (window.google?.accounts?.oauth2 ? resolve(window.google.accounts.oauth2) : reject(new Error('gis')));
    s.onerror = () => { gisPromesa = null; reject(new Error('gis')); };
    document.head.appendChild(s);
  });
  return gisPromesa;
}

export class DriveContentPublisher implements ContentPublisher {
  readonly disponible: boolean;
  private readonly clientId: string;

  constructor(clientId: string) {
    this.clientId = clientId;
    this.disponible = Boolean(clientId);
  }

  private tokenVigente(): string | null {
    const t = leer<TokenGuardado>(TOKEN_KEY);
    return t && t.caduca > Date.now() + 60_000 ? t.token : null;
  }

  tienePermiso(): boolean {
    return this.disponible && this.tokenVigente() !== null;
  }

  /** Pide un token a Google. Debe llamarse desde un clic (si no, el navegador bloquea la ventana). */
  private async pedirToken(): Promise<string> {
    const oauth2 = await cargarGis();
    return new Promise((resolve, reject) => {
      const cliente = oauth2.initTokenClient({
        client_id: this.clientId,
        scope: SCOPE,
        callback: (r) => {
          if (!r.access_token) { reject(new Error(r.error || 'sin permiso')); return; }
          guardar(TOKEN_KEY, { token: r.access_token, caduca: Date.now() + (r.expires_in ?? 3600) * 1000 });
          resolve(r.access_token);
        },
        error_callback: (e) => reject(new Error(e.type)),
      });
      cliente.requestAccessToken({ prompt: '' });
    });
  }

  private async api(token: string, url: string, init: RequestInit = {}): Promise<Response> {
    return fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
  }

  /** Id del documento: el recordado, o el que la app creó antes (se busca por su marca). */
  private async buscarArchivo(token: string): Promise<string | null> {
    const guardado = leer<string>(FILE_KEY);
    if (guardado) {
      const r = await this.api(token, `https://www.googleapis.com/drive/v3/files/${guardado}?fields=id,trashed`);
      if (r.ok && !(await r.json() as { trashed?: boolean }).trashed) return guardado;
    }
    const q = encodeURIComponent("appProperties has { key='oposicionApp' and value='contenido' } and trashed = false");
    const r = await this.api(token, `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&spaces=drive`);
    if (!r.ok) return null;
    const id = (await r.json() as { files?: Array<{ id: string }> }).files?.[0]?.id ?? null;
    if (id) guardar(FILE_KEY, id);
    return id;
  }

  private cuerpo(metadatos: object, html: string): { body: string; tipo: string } {
    const b = `oposicion${Math.random().toString(36).slice(2)}`;
    const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadatos)}\r\n`
      + `--${b}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n${html}\r\n--${b}--`;
    return { body, tipo: `multipart/related; boundary=${b}` };
  }

  async publicar(html: string, { pedirPermiso }: { pedirPermiso: boolean }): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
    if (!this.disponible) return { ok: false, error: 'La copia en Drive aún no está configurada.' };
    try {
      let token = this.tokenVigente();
      if (!token) {
        if (!pedirPermiso) return { ok: false, error: 'Falta el permiso de Google. Pulsa «Actualizar en Drive».' };
        token = await this.pedirToken();
      }
      const id = await this.buscarArchivo(token);
      let r: Response;
      if (id) {
        const { body, tipo } = this.cuerpo({ name: NOMBRE }, html);
        r = await this.api(token, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=multipart&fields=id,webViewLink`, { method: 'PATCH', headers: { 'Content-Type': tipo }, body });
      } else {
        const { body, tipo } = this.cuerpo({ name: NOMBRE, mimeType: 'application/vnd.google-apps.document', appProperties: MARCA }, html);
        r = await this.api(token, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', { method: 'POST', headers: { 'Content-Type': tipo }, body });
      }
      if (r.status === 401) {
        try { localStorage.removeItem(TOKEN_KEY); } catch { /* nada */ }
        return { ok: false, error: 'El permiso de Google ha caducado. Pulsa «Actualizar en Drive».' };
      }
      if (!r.ok) return { ok: false, error: `Google Drive no ha aceptado la copia (error ${r.status}).` };
      const f = await r.json() as { id: string; webViewLink?: string };
      guardar(FILE_KEY, f.id);
      return { ok: true, url: f.webViewLink ?? `https://docs.google.com/document/d/${f.id}/edit` };
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'popup_closed' || msg === 'access_denied') return { ok: false, error: 'No se ha dado permiso en la ventana de Google.' };
      if (msg === 'popup_failed_to_open') return { ok: false, error: 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes para esta página.' };
      return { ok: false, error: 'No se ha podido conectar con Google Drive.' };
    }
  }
}
