import { useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { postJson } from "@/lib/api";
import { useSignIn, type LoginState } from "@/lib/session";
import AuthPage from "./AuthPage";
import GoogleButton from "./GoogleButton";

export default function Register() {
  const navigate = useNavigate();
  const state = useLocation().state as LoginState | null;
  const signIn = useSignIn();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Set when the new account waits for its email to be confirmed.
  const [sent, setSent] = useState("");
  // Blocks a second submit that arrives before the button is disabled.
  const sending = useRef(false);

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setError("");
    setLoading(true);

    try {
      const result = await postJson("/auth/register", { name, email, password });
      if (result.verifyNeeded) return setSent(result.message);
      signIn(result);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
      sending.current = false;
    }
  }

  return (
    <AuthPage title="Create an account" intro="Your interviews and scores are saved to it.">
      {sent ? (
        <p className="notice" role="status">{sent}</p>
      ) : (
        <>
          <GoogleButton onPasswordNeeded={(google) => navigate("/login", { state: { from: state?.from, google } })} />
          <form onSubmit={handleRegister}>
            <label>
              Name
              <input type="text" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Email
              <input type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label>
              Password
              <input type="password" autoComplete="new-password" minLength={8} maxLength={128} aria-describedby="password-rule" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <span id="password-rule" className="sr-only">At least 8 characters.</span>
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn" disabled={loading}>{loading ? "Creating account..." : "Create account"}</button>
          </form>
        </>
      )}
    </AuthPage>
  );
}
