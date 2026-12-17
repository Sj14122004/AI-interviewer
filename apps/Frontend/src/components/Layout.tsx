import { Outlet } from "react-router-dom";
import { isSignedIn } from "@/lib/session";
import Footer from "./Footer";
import Sidebar from "./Sidebar";
import TopNav from "./TopNav";

// The sidebar belongs to the signed-in app. Visitors get the landing page's
// top bar on the pages they can open.
export default function Layout() {
  if (!isSignedIn()) {
    return (
      <>
        <TopNav />
        <main className="public-main"><Outlet /></main>
        <Footer />
      </>
    );
  }

  return (
    <div className="shell">
      <Sidebar />
      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  );
}
