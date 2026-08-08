import { Outlet } from "react-router-dom";
import { useState } from "react";
import { Menu, X } from "lucide-react";

import Sidebar from "./Sidebar";
import "../../styles/Layout.css";

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="app-layout">

      <button
    className={`menu-btn ${sidebarOpen ? "open" : ""}`}
    onClick={() => setSidebarOpen(!sidebarOpen)}
>
    {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
</button>

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="page-content">
        <Outlet />
      </main>

    </div>
  );
}