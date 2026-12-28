import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { postJson } from "@/lib/api";
import { useSignIn } from "@/lib/session";
import AuthPage from "./AuthPage";

// The pages behind the links in account emails. They use the login page's
// layout and form styles.

export function ForgotPassword() {
  const start = (useLocation().state as { email?: string } | null)?.email ?? "";
  const [email, setEmail] = useState(start);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sending = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setError("");
    setLoading(true);
    try {
      setSent((await postJson("/auth/forgot-password", { email })).message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
      sending.current = false;
    }
  }

  return (
    <AuthPage title="Reset your password" intro="We'll email you a link to choose a new password.">
      {sent ? (
        <p className="notice" role="status">{sent}</p>
      ) : (
        <form onSubmit={submit}>
          <label>
            Email
            <input type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="btn" disabled={loading}>{loading ? "Sending..." : "Send the link"}</button>
        </form>
      )}
      <p><Link to="/login">Back to log in</Link></p>
    </AuthPage>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const signIn = useSignIn();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sending = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setError("");
    setLoading(true);
    try {
      signIn(await postJson("/auth/reset-password", { token, password }));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
      sending.current = false;
    }
  }

  return (
    <AuthPage title="Choose a new password" intro="Other devices signed in to your account will be logged out.">
      <form onSubmit={submit}>
        <label>
          New password
          <input type="password" autoComplete="new-password" minLength={8} maxLength={128} aria-describedby="password-rule" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <span id="password-rule" className="sr-only">At least 8 characters.</span>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={loading}>{loading ? "Saving..." : "Save and log in"}</button>
      </form>
      {error && <p><Link to="/forgot-password">Ask for a new link</Link></p>}
    </AuthPage>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const signIn = useSignIn();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    // Development runs effects twice; the link only works once.
    if (started.current) return;
    started.current = true;
    postJson("/auth/verify-email", { token: params.get("token") ?? "" })
      .then(signIn)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <AuthPage title="Confirm your email" intro="This takes a moment.">
      {error ? (
        <>
          <p className="form-error" role="alert">{error}</p>
          <p><Link to="/login">Log in to get a new link</Link></p>
        </>
      ) : (
        <p className="notice" role="status">Confirming your email...</p>
      )}
    </AuthPage>
  );
}
