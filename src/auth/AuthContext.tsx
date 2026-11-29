import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  updatePassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { deleteField, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { toUser } from "../lib/convert";
import { clearUserStore } from "../lib/userStore";
import { normalizeUsername, usernameToEmail } from "../lib/username";
import type { UserProfile } from "../types";

interface AuthValue {
  /** True until Firebase reports the initial auth state and the profile loads. */
  loading: boolean;
  user: User | null;
  profile: UserProfile | null;
  /** undefined while loading; null when nobody is administrator yet. */
  adminUid: string | null | undefined;
  isAdmin: boolean;
  signUp: (username: string, displayName: string, password: string) => Promise<void>;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  claimAdmin: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updatePhoto: (photoData: string | null) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [adminUid, setAdminUid] = useState<string | null | undefined>(undefined);
  const registering = useRef(false);
  const approvedRef = useRef(false);
  const profileSeen = useRef(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setAuthReady(true);
      if (!next) {
        setProfile(null);
        setProfileReady(false);
        setAdminUid(undefined);
      }
    });
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    approvedRef.current = false;
    profileSeen.current = false;
    return onSnapshot(
      doc(db, "users", uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.exists()) {
          const next = toUser(snap);
          // Na mudança de pendente para aprovado, espera o servidor confirmar: as regras
          // de segurança consultam o status no servidor, não no cache local. Numa
          // abertura a frio o perfil já aprovado é usado direto, mesmo sem internet.
          if (next?.status === "approved" && snap.metadata.hasPendingWrites && !approvedRef.current && profileSeen.current) return;
          profileSeen.current = true;
          approvedRef.current = next?.status === "approved";
          setProfile(next);
          setProfileReady(true);
        } else if (!snap.metadata.fromCache && !registering.current && auth.currentUser) {
          // Conta criada sem perfil (por exemplo, falha de rede no cadastro): recria.
          const email = auth.currentUser.email ?? "";
          const username = email.split("@")[0];
          void setDoc(doc(db, "users", uid), {
            username,
            displayName: auth.currentUser.displayName || username,
            status: "pending",
            createdAt: serverTimestamp(),
            lastSeen: serverTimestamp(),
          });
        }
      },
      () => setProfileReady(true),
    );
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, "meta", "admin"),
      (snap) => setAdminUid(snap.exists() ? (snap.data().uid as string) : null),
      () => setAdminUid(null),
    );
  }, [uid]);

  const signUp = useCallback(async (username: string, displayName: string, password: string) => {
    registering.current = true;
    try {
      const normalized = normalizeUsername(username);
      const credential = await createUserWithEmailAndPassword(auth, usernameToEmail(normalized), password);
      const name = displayName.trim();
      await updateProfile(credential.user, { displayName: name });
      await setDoc(doc(db, "users", credential.user.uid), {
        username: normalized,
        displayName: name,
        status: "pending",
        createdAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
      });
    } finally {
      registering.current = false;
    }
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    await signInWithEmailAndPassword(auth, usernameToEmail(username), password);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    clearUserStore();
  }, []);

  const claimAdmin = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    await setDoc(doc(db, "meta", "admin"), { uid: current.uid });
    await updateDoc(doc(db, "users", current.uid), { status: "approved" });
  }, []);

  const updateDisplayName = useCallback(async (displayName: string) => {
    const current = auth.currentUser;
    if (!current) return;
    const name = displayName.trim();
    await updateDoc(doc(db, "users", current.uid), { displayName: name });
    await updateProfile(current, { displayName: name });
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const current = auth.currentUser;
    if (!current?.email) return;
    await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, currentPassword));
    await updatePassword(current, newPassword);
  }, []);

  const updatePhoto = useCallback(async (photoData: string | null) => {
    const current = auth.currentUser;
    if (!current) return;
    await updateDoc(doc(db, "users", current.uid), { photoData: photoData ?? deleteField() });
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      loading: !authReady || (!!user && !profileReady),
      user,
      profile,
      adminUid,
      isAdmin: !!user && adminUid === user.uid,
      signUp,
      signIn,
      signOut,
      claimAdmin,
      updateDisplayName,
      changePassword,
      updatePhoto,
    }),
    [authReady, user, profile, profileReady, adminUid, signUp, signIn, signOut, claimAdmin, updateDisplayName, changePassword, updatePhoto],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
