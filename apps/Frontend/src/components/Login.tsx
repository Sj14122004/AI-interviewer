import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { postJson } from "@/lib/api";
import { useSignIn, type LoginState } from "@/lib/session";
import AuthPage from "./AuthPage";
import GoogleButton from "./GoogleButton";

export default function Login() {
  const state = useLocation().state as LoginState | null;
  const signIn = useSignIn();
  const [google, setGoogle] = useState(state?.google);
  const [email, setEmail] = useState(google?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Blocks a second submit that arrives before the button is disabled.
  const sending = useRef(false);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setError("");
    setLoading(true);

    try {
      signIn(await postJson("/auth/login", { email, password, googleCredential: google?.credential }));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
      sending.current = false;
    }
  }

  return (
    <AuthPage title="Log in" intro="Pick up your interview practice where you left off.">
      {google ? (
        <p className="notice" role="status">{google.message}</p>
      ) : (
        <GoogleButton onPasswordNeeded={(next) => { setGoogle(next); setEmail(next.email); }} />
      )}
      <form onSubmit={handleLogin}>
        <label>
          Email
          <input type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} readOnly={!!google} required />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={loading}>
          {loading ? "Logging in..." : google ? "Log in and connect Google" : "Log in"}
        </button>
      </form>
      <p><Link to="/forgot-password" state={{ email }}>Forgot your password?</Link></p>
    </AuthPage>
  );
}
