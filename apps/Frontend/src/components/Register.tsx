import { useState, type FormEvent } from "react";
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

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await postJson("/auth/register", { name, email, password });
      signIn(await postJson("/auth/login", { email, password }));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <AuthPage title="Create an account" intro="Your interviews and scores are saved to it.">
      <GoogleButton onPasswordNeeded={(google) => navigate("/login", { state: { from: state?.from, google } })} />
      <form onSubmit={handleRegister}>
        <label>
          Name
          <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={loading}>{loading ? "Creating account..." : "Create account"}</button>
      </form>
    </AuthPage>
  );
}
