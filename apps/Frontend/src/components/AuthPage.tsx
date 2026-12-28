import type { ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { LoginState } from "@/lib/session";
import RobotFace from "./RobotFace";

type AuthPageProps = {
  title: string;
  intro: string;
  children: ReactNode;
};

export default function AuthPage({ title, intro, children }: AuthPageProps) {
  const from = (useLocation().state as LoginState | null)?.from;

  return (
    <div className="auth">
      <main className="auth-form">
        <Link to="/" className="brand">AI Interviewer</Link>
        <nav className="auth-switch" aria-label="Account">
          <NavLink to="/login" state={{ from }} replace>Log in</NavLink>
          <NavLink to="/register" state={{ from }} replace>Create account</NavLink>
        </nav>
        <h1>{title}</h1>
        <p>{intro}</p>
        {children}
      </main>
      <RobotFace speech={null} />
    </div>
  );
}
