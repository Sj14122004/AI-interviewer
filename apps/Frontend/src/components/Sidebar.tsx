import {
  House,
  LayoutDashboard,
  Mic,
  BarChart3,
  FileText,
  HelpCircle,
  Mail,
  Settings,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

import "../../styles/Sidebar.css";

type SidebarProps = {
  open: boolean;
};

export default function Sidebar({ open }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <div className="logo">
        
        <h2>InterviewAI</h2>
      </div>

      <div className="menu-title">Main Menu</div>

      <div className="menu">

        <div
          className={`menu-item ${location.pathname === "/" ? "active" : ""}`}
          onClick={() => navigate("/")}
        >
          <House size={20} />
          <span>Home</span>
        </div>

        <div
          className={`menu-item ${
            location.pathname === "/interview" ? "active" : ""
          }`}
          onClick={() => navigate("/interview")}
        >
          <Mic size={20} />
          <span>Interview</span>
        </div>

        

        <div
          className="menu-item"
          onClick={() => navigate("/analytics")}
        >
          <BarChart3 size={20} />
          <span>Analytics</span>
        </div>

        

      </div>

      <div className="menu-title general">
        General
      </div>

      <div className="menu">

        <div
          className={`menu-item ${
            location.pathname === "/faq" ? "active" : ""
          }`}
          onClick={() => navigate("/faq")}
        >
          <HelpCircle size={20} />
          <span>FAQ</span>
        </div>
        <div
        className={`menu-item ${
          location.pathname === "/contact" ? "active" : ""
        }`}
        onClick={() => navigate("/contact")}
      >
        <Mail size={20} />
        <span>Contact Us</span>
</div>
        

      </div>
    </aside>
  );
}