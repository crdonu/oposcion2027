// Raíz de composición: aquí se eligen las implementaciones concretas de los puertos.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { AuthService, ContentPublisher, DataRepository } from './application/ports';
import { DriveContentPublisher } from './infrastructure/DriveContentPublisher';
import { App } from './presentation/App';
import { LocalStorageRepository } from './infrastructure/LocalStorageRepository';
import { PasswordAuth } from './infrastructure/PasswordAuth';
import { FIREBASE_CONFIG, GOOGLE_CLIENT_ID, PASSWORD_SHA256, SESSION_KEY, STORAGE_KEY } from './config';
import { setupPwa } from './infrastructure/pwa';
import './presentation/styles.css';

setupPwa();

async function compose(): Promise<{ auth: AuthService; repository: DataRepository; cloud: boolean }> {
  const local = new LocalStorageRepository(STORAGE_KEY);
  if (FIREBASE_CONFIG) {
    // Carga diferida: el código de Firebase solo se descarga si se usa.
    const [{ createFirebase }, { FirebaseAuth }, { FirestoreRepository }] = await Promise.all([
      import('./infrastructure/firebase/createFirebase'),
      import('./infrastructure/firebase/FirebaseAuth'),
      import('./infrastructure/firebase/FirestoreRepository'),
    ]);
    const { auth, db } = createFirebase(FIREBASE_CONFIG);
    return { auth: new FirebaseAuth(auth), repository: new FirestoreRepository(db, auth, local), cloud: true };
  }
  return { auth: new PasswordAuth(PASSWORD_SHA256, SESSION_KEY), repository: local, cloud: false };
}

const publisher: ContentPublisher = new DriveContentPublisher(GOOGLE_CLIENT_ID);

compose().then(({ auth, repository, cloud }) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App auth={auth} repository={repository} cloud={cloud} publisher={publisher} />
    </StrictMode>,
  );
});
