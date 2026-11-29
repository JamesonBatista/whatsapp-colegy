import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

// Configuração web do Firebase. Estes valores identificam o projeto e são
// públicos por design; quem protege os dados são as regras de segurança
// (firestore.rules) e a autenticação.
const firebaseConfig = {
  apiKey: "AIzaSyBNQ5dWe3B6d8iwv_qRJA_oDWXEwP4BLZk",
  authDomain: "whatsapp-sophia-colegy.firebaseapp.com",
  projectId: "whatsapp-sophia-colegy",
  messagingSenderId: "734216475102",
  appId: "1:734216475102:web:2e9ab2474a997a9b8dcd4f",
};

const useEmulators = import.meta.env.VITE_USE_EMULATORS === "true";
const usePersistentCache = !useEmulators || import.meta.env.VITE_PERSISTENT_CACHE === "true";

export const app = initializeApp(
  useEmulators ? { ...firebaseConfig, projectId: "demo-colegy" } : firebaseConfig,
);

export const auth = getAuth(app);

export const db = initializeFirestore(app, {
  localCache: usePersistentCache ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : undefined,
});

if (useEmulators) {
  const host = window.location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}
