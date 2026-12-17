import { useEffect, useRef, useState } from "react";
import { ApiError, apiJson, postJson } from "@/lib/api";
import { useSignIn, type LoginState } from "@/lib/session";

type GoogleAccounts = {
  initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
};

declare global {
  interface Window { google?: { accounts: { id: GoogleAccounts } } }
}

let script: Promise<void> | undefined;

function loadGoogle() {
  script ??= new Promise<void>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = "https://accounts.google.com/gsi/client";
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => {
      script = undefined;
      tag.remove();
      reject(new Error("Google sign-in couldn't load. Check your connection or ad blocker."));
    };
    document.head.append(tag);
  });
  return script;
}

type GoogleButtonProps = {
  onPasswordNeeded: (google: NonNullable<LoginState["google"]>) => void;
};

export default function GoogleButton({ onPasswordNeeded }: GoogleButtonProps) {
  const slot = useRef<HTMLDivElement>(null);
  const signIn = useSignIn();
  const [missingSetup, setMissingSetup] = useState(false);
  const [error, setError] = useState("");

  // Google keeps the first callback it is given, so it calls the latest one
  // through a ref.
  const handle = useRef<(credential: string) => void>(() => {});
  handle.current = async (credential) => {
    setError("");
    try {
      signIn(await postJson("/auth/google", { credential }));
    } catch (err) {
      if (err instanceof ApiError && err.body?.passwordNeeded) {
        onPasswordNeeded({ credential, email: err.body.email, message: err.message });
      } else {
        setError((err as Error).message);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { clientId } = await apiJson<{ clientId: string | null }>("/auth/google");
      if (cancelled) return;
      if (!clientId) return setMissingSetup(true);

      await loadGoogle();
      if (cancelled || !slot.current || !window.google) return;

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => handle.current(response.credential),
      });
      window.google.accounts.id.renderButton(slot.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        width: slot.current.offsetWidth,
      });
    })().catch((err) => !cancelled && setError(err.message));

    return () => { cancelled = true; };
  }, []);

  // Visitors never see a button that can't work. Developers see why.
  if (missingSetup && process.env.NODE_ENV === "production") return null;

  return (
    <div className="google">
      {missingSetup ? (
        <>
          <button type="button" className="btn btn-quiet" disabled>Continue with Google</button>
          <p className="hint">To turn this on, add GOOGLE_CLIENT_ID to apps/backend/.env. The README has the steps.</p>
        </>
      ) : (
        <div ref={slot} className="google-slot" />
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="or"><span>or</span></p>
    </div>
  );
}
