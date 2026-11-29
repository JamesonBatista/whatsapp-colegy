import { useEffect, useState } from "react";
import { useAuth } from "./auth/AuthContext";
import { AuthScreen } from "./pages/AuthScreen";
import { ClaimAdminScreen, WaitingScreen } from "./pages/StatusScreens";
import { Shell } from "./pages/Shell";
import { CallOverlay } from "./call/CallOverlay";

const SLOW_START_MS = 8000;

async function resetAppAndReload() {
  try {
    const registrations = await navigator.serviceWorker?.getRegistrations();
    await Promise.all((registrations ?? []).map((registration) => registration.unregister()));
    const keys = await caches?.keys();
    await Promise.all((keys ?? []).map((key) => caches.delete(key)));
  } finally {
    window.location.reload();
  }
}

function Splash() {
  const [slow, setSlow] = useState(false);
  const { signOut } = useAuth();

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_START_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="splash">
      <div className="splash-logo">Conversas</div>
      <div className="spinner" />
      {slow && (
        <div className="splash-slow" role="status">
          <p>Está demorando mais que o normal. Confira a internet ou tente de novo.</p>
          <button onClick={() => void resetAppAndReload()}>Recarregar o app</button>
          <button className="secondary" onClick={() => void signOut().then(() => window.location.reload())}>
            Sair e entrar de novo
          </button>
        </div>
      )}
    </div>
  );
}

export function App() {
  const { loading, user, profile, adminUid } = useAuth();

  let content;
  if (loading) {
    content = <Splash />;
  } else if (!user || !profile) {
    content = <AuthScreen />;
  } else if (profile.status === "approved") {
    content = <Shell />;
  } else if (adminUid === undefined) {
    content = <Splash />;
  } else if (adminUid === null) {
    content = <ClaimAdminScreen />;
  } else {
    content = <WaitingScreen status={profile.status} />;
  }

  return (
    <>
      {content}
      <CallOverlay />
    </>
  );
}
