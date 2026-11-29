import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";

// Configuração web do Firebase. Estes valores identificam o projeto e são
// públicos por design; quem protege os dados são as regras de segurança
// (firestore.rules e storage.rules) e a autenticação.
const firebaseConfig = {
  apiKey: "AIzaSyBNQ5dWe3B6d8iwv_qRJA_oDWXEwP4BLZk",
  authDomain: "whatsapp-sophia-colegy.firebaseapp.com",
  projectId: "whatsapp-sophia-colegy",
  storageBucket: "whatsapp-sophia-colegy.firebasestorage.app",
  messagingSenderId: "734216475102",
  appId: "1:734216475102:web:2e9ab2474a997a9b8dcd4f",
};

const useEmulators = import.meta.env.VITE_USE_EMULATORS === "true";

export const app = initializeApp(
  useEmulators ? { ...firebaseConfig, projectId: "demo-colegy" } : firebaseConfig,
);

export const auth = getAuth(app);

export const db = initializeFirestore(app, {
  localCache: useEmulators ? undefined : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

export const storage = getStorage(app);

if (useEmulators) {
  const host = window.location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectStorageEmulator(storage, host, 9199);
}
