import { useLocation, useNavigate } from "react-router-dom";

export type Session = { token: string; user: { name: string; email: string } };

// Where to go after logging in, plus a Google sign-in waiting for a password.
export type LoginState = { from?: string; google?: { credential: string; email: string; message: string } };

export const isSignedIn = () => !!localStorage.getItem("token");
export const userName = () => localStorage.getItem("name") ?? "";

export function signOut() {
  localStorage.removeItem("token");
  localStorage.removeItem("name");
}

// Saves the session, then opens the page the person was trying to reach.
export function useSignIn() {
  const navigate = useNavigate();
  const state = useLocation().state as LoginState | null;

  return ({ token, user }: Session) => {
    localStorage.setItem("token", token);
    localStorage.setItem("name", user.name);
    navigate(state?.from ?? "/home", { replace: true });
  };
}
