import { Component, type ReactNode } from "react";
import { reportError } from "@/lib/errors";

// A page's file can be missing after a new version is published, while an
// old tab is still open. Reloading once fetches the new version.
const RELOADED = "reloaded-after-update";
const isMissingFile = (error: Error) =>
  /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(error.message);

type State = { error: Error | null };

// Catches a crash in any page, so the visitor sees a way out instead of a blank screen.
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error) {
    if (isMissingFile(error) && !sessionStorage.getItem(RELOADED)) {
      sessionStorage.setItem(RELOADED, "1");
      window.location.reload();
      return;
    }
    reportError(error);
  }

  override render() {
    if (!this.state.error) {
      sessionStorage.removeItem(RELOADED);
      return this.props.children;
    }

    return (
      <div className="page">
        <div className="card empty" role="alert">
          <h1>Something went wrong on this page</h1>
          <p>Reload to try again. Your interviews and scores are saved.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
