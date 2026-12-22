import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import axios from "axios";
import { LOGGED_OUT_EVENT, watch401 } from "../admin";

export interface AdminUser {
  id: number;
  email: string;
  name: string;
}

type State = { kind: "loading" } | { kind: "setup" } | { kind: "login" } | { kind: "in"; admin: AdminUser } | { kind: "offline" };

watch401(axios);

const errorText = (err: unknown, fallback: string) =>
  (axios.isAxiosError(err) && (err.response?.data as { error?: string } | undefined)?.error) || fallback;

// Shows the panel only to a logged-in trainer. With no account yet it offers to
// create the first one, using the one-time code from the server log.
export default function AuthGate({ children }: { children: (admin: AdminUser, logout: () => void) => ReactNode }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const check = () =>
      axios
        .get<{ admin: AdminUser | null; setupNeeded: boolean }>("/api/auth/status")
        .then(({ data }) => setState(data.admin ? { kind: "in", admin: data.admin } : data.setupNeeded ? { kind: "setup" } : { kind: "login" }))
        .catch(() => setState({ kind: "offline" }));
    check();
    const onLoggedOut = () => setState((s) => (s.kind === "in" ? { kind: "login" } : s));
    window.addEventListener(LOGGED_OUT_EVENT, onLoggedOut);
    return () => window.removeEventListener(LOGGED_OUT_EVENT, onLoggedOut);
  }, []);

  const logout = () => {
    axios.post("/api/auth/logout").finally(() => setState({ kind: "login" }));
  };

  if (state.kind === "in") return <>{children(state.admin, logout)}</>;
  if (state.kind === "loading") return <div className="auth-page" />;
  if (state.kind === "offline")
    return (
      <div className="auth-page">
        <div className="auth-card">
          <p className="auth-logo">FitDomek</p>
          <h1>Brak połączenia z serwerem</h1>
          <button className="btn-primary" onClick={() => window.location.reload()}>Odśwież</button>
        </div>
      </div>
    );
  return <AuthForm setup={state.kind === "setup"} onIn={(admin) => setState({ kind: "in", admin })} />;
}

function AuthForm({ setup, onIn }: { setup: boolean; onIn: (a: AdminUser) => void }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = setup
        ? await axios.post<{ admin: AdminUser }>("/api/auth/setup", { code, name, email, password })
        : await axios.post<{ admin: AdminUser }>("/api/auth/login", { email, password });
      onIn(data.admin);
    } catch (err) {
      setError(errorText(err, "Nie udało się. Spróbuj ponownie."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <p className="auth-logo">FitDomek</p>
        <h1>{setup ? "Załóż konto trenerki" : "Panel studia"}</h1>
        {setup && (
          <p className="auth-hint">
            Kod znajdziesz w logach serwera: Railway → Deployments → View logs, linia „Kod do założenia konta”.
          </p>
        )}
        {setup && (
          <div className="form-row">
            <label htmlFor="a-code">Kod z logów</label>
            <input id="a-code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" placeholder="XXXXX-XXXXX" required />
          </div>
        )}
        {setup && (
          <div className="form-row">
            <label htmlFor="a-name">Imię</label>
            <input id="a-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </div>
        )}
        <div className="form-row">
          <label htmlFor="a-email">E-mail</label>
          <input id="a-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </div>
        <div className="form-row">
          <label htmlFor="a-pass">Hasło{setup ? " (co najmniej 8 znaków)" : ""}</label>
          <input id="a-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={setup ? "new-password" : "current-password"} minLength={setup ? 8 : undefined} required />
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="btn-primary" disabled={busy}>{busy ? "Chwila…" : setup ? "Załóż konto" : "Zaloguj się"}</button>
      </form>
    </div>
  );
}
