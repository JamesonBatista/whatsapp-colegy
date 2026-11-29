import { useAuth } from "./auth/AuthContext";
import { AuthScreen } from "./pages/AuthScreen";
import { ClaimAdminScreen, WaitingScreen } from "./pages/StatusScreens";
import { Shell } from "./pages/Shell";
import { CallOverlay } from "./call/CallOverlay";

function Splash() {
  return (
    <div className="splash">
      <div className="splash-logo">Conversas</div>
      <div className="spinner" />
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
