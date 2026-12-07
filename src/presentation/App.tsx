import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { AuthService, ContentPublisher, DataRepository } from '../application/ports';
import { DriveSyncProvider } from './state/DriveSync';
import { AppStoreProvider } from './state/AppStore';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { PlanificacionPage } from './pages/PlanificacionPage';
import { FichasPage } from './pages/FichasPage';
import { ProgramacionPage } from './pages/ProgramacionPage';
import { RequisitosPage } from './pages/RequisitosPage';
import { DocumentosPage } from './pages/DocumentosPage';
import { ConvocatoriaPage } from './pages/ConvocatoriaPage';
import { NormativaPage } from './pages/NormativaPage';
import { AjustesPage } from './pages/AjustesPage';

export function App({ auth, repository, cloud, publisher }: { auth: AuthService; repository: DataRepository; cloud: boolean; publisher: ContentPublisher }) {
  const [logged, setLogged] = useState<boolean | null>(null);

  useEffect(() => {
    auth.init().then(setLogged);
  }, [auth]);

  if (logged === null) return <div className="loading">Cargando…</div>;

  if (!logged) {
    return <LoginPage needsEmail={auth.needsEmail} onLogin={async (c) => { const ok = await auth.login(c); if (ok) setLogged(true); return ok; }} />;
  }

  return (
    <AppStoreProvider repository={repository}>
      <DriveSyncProvider publisher={publisher}>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/planificacion" element={<PlanificacionPage />} />
            <Route path="/temario" element={<FichasPage key="tema" kind="tema" title="Temario" icon="tema" color="var(--c-tema)" nuevo="Nuevo tema" />} />
            <Route path="/casos" element={<FichasPage key="caso" kind="caso" title="Casos prácticos" icon="caso" color="var(--c-caso)" nuevo="Nuevo caso" />} />
            <Route path="/programacion" element={<ProgramacionPage />} />
            <Route path="/programacion/requisitos" element={<RequisitosPage />} />
            <Route path="/programacion/documentos" element={<DocumentosPage />} />
            <Route path="/normativa" element={<NormativaPage />} />
            <Route path="/convocatoria" element={<ConvocatoriaPage />} />
            <Route path="/ajustes" element={<AjustesPage cloud={cloud} onLogout={async () => { await auth.logout(); setLogged(false); }} />} />
            <Route path="*" element={<Navigate to="/planificacion" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
      </DriveSyncProvider>
    </AppStoreProvider>
  );
}
