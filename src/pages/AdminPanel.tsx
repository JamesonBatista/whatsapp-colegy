import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { db } from "../firebase";
import { toUser } from "../lib/convert";
import type { UserProfile, UserStatus } from "../types";

const SECTIONS: Array<{ status: UserStatus; title: string; empty: string }> = [
  { status: "pending", title: "Aguardando aprovação", empty: "Nenhuma conta esperando." },
  { status: "approved", title: "Contas aprovadas", empty: "Nenhuma conta aprovada." },
  { status: "blocked", title: "Contas bloqueadas", empty: "Nenhuma conta bloqueada." },
];

export function AdminPanel() {
  const { user, isAdmin } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    return onSnapshot(
      collection(db, "users"),
      (snap) =>
        setUsers(
          snap.docs
            .map((d) => toUser(d))
            .filter((u): u is UserProfile => u !== null)
            .sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR")),
        ),
      () => setError("Não foi possível carregar as contas."),
    );
  }, [isAdmin]);

  const setStatus = async (uid: string, status: UserStatus) => {
    setError(null);
    try {
      await updateDoc(doc(db, "users", uid), { status });
    } catch {
      setError("Não foi possível atualizar a conta.");
    }
  };

  return (
    <div className="page">
      <header className="topbar chat-topbar">
        <Link to="/" className="icon-button back-always" aria-label="Voltar">
          <Icon name="back" />
        </Link>
        <h2>Administração</h2>
      </header>

      {!isAdmin ? (
        <div className="empty">Apenas o administrador pode ver esta página.</div>
      ) : (
        <div className="list">
          {error && (
            <div className="error-bar" role="alert">
              {error}
            </div>
          )}
          {SECTIONS.map((section) => {
            const rows = users.filter((u) => u.status === section.status);
            return (
              <section key={section.status}>
                <h3 className="section-title">
                  {section.title} ({rows.length})
                </h3>
                {rows.length === 0 && <div className="empty small">{section.empty}</div>}
                {rows.map((row) => (
                  <div className="admin-row" key={row.uid}>
                    <Avatar name={row.displayName} seed={row.uid} size={44} photo={row.photoData} />
                    <div className="chat-row-body">
                      <div className="chat-row-name">{row.displayName}</div>
                      <div className="chat-row-preview">@{row.username}</div>
                    </div>
                    <div className="admin-actions">
                      {row.status !== "approved" && (
                        <button className="chip approve" onClick={() => void setStatus(row.uid, "approved")}>
                          Aprovar
                        </button>
                      )}
                      {row.status === "pending" && (
                        <button className="chip block" onClick={() => void setStatus(row.uid, "blocked")}>
                          Recusar
                        </button>
                      )}
                      {row.status === "approved" && row.uid !== user?.uid && (
                        <button className="chip block" onClick={() => void setStatus(row.uid, "blocked")}>
                          Bloquear
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
