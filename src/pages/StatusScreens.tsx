import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import type { UserStatus } from "../types";

export function WaitingScreen({ status }: { status: UserStatus }) {
  const { profile, signOut } = useAuth();
  const blocked = status === "blocked";

  return (
    <div className="auth-page">
      <div className="auth-card center">
        <img src="/icon.svg" alt="" width={72} height={72} />
        <h1>{blocked ? "Acesso bloqueado" : "Aguardando aprovação"}</h1>
        <p>
          {blocked
            ? "O administrador bloqueou o acesso desta conta."
            : `Olá, ${profile?.displayName ?? ""}! Sua conta foi criada. Assim que o administrador aprovar, você poderá conversar. Esta tela atualiza sozinha.`}
        </p>
        {!blocked && <div className="spinner" />}
        <button className="secondary" onClick={() => void signOut()}>
          Sair
        </button>
      </div>
    </div>
  );
}

export function ClaimAdminScreen() {
  const { claimAdmin, signOut, profile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    setBusy(true);
    setError(null);
    try {
      await claimAdmin();
    } catch {
      setError("Não foi possível configurar o administrador. Alguém pode ter feito isso antes de você.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card center">
        <img src="/icon.svg" alt="" width={72} height={72} />
        <h1>Configuração inicial</h1>
        <p>
          Ainda não existe um administrador. Quem for administrador aprova ou bloqueia as contas das amigas. Você está
          entrando como <strong>{profile?.displayName}</strong>.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" onClick={() => void claim()} disabled={busy}>
          {busy ? "Aguarde..." : "Tornar-me administrador"}
        </button>
        <button className="secondary" onClick={() => void signOut()}>
          Sair
        </button>
      </div>
    </div>
  );
}
