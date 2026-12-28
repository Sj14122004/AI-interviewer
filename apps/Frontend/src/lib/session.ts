import { useLocation, useNavigate } from "react-router-dom";
import { BACKEND_URL } from "./config";

// The sign-in itself is a cookie that page scripts can't read. The browser
// keeps only the first name, which also says that someone is signed in.
export type Session = { user: { name: string; email: string } };

// Where to go after logging in, plus a Google sign-in waiting for a password.
export type LoginState = { from?: string; google?: { credential: string; email: string; message: string } };

export const isSignedIn = () => !!localStorage.getItem("name");
export const userName = () => localStorage.getItem("name") ?? "";

export function signOut() {
  localStorage.removeItem("token");
  localStorage.removeItem("name");
  // Clears the cookie. The page moves on without waiting for the answer.
  fetch(`${BACKEND_URL}/api/v1/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
}

// Saves the session, then opens the page the person was trying to reach.
export function useSignIn() {
  const navigate = useNavigate();
  const state = useLocation().state as LoginState | null;

  return ({ user }: Session) => {
    localStorage.removeItem("token");
    localStorage.setItem("name", user.name);
    navigate(state?.from ?? "/home", { replace: true });
  };
}
