import {
  House,
  Mic,
  BarChart3,
  HelpCircle,
  Mail,
  FileText,
} from "lucide-react";

import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";

import "../../styles/Sidebar.css";

type SidebarProps = {
  open: boolean;
  onClose: () => void;
};

export default function Sidebar({ open, onClose }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const sidebarRef = useRef<HTMLElement>(null);

  // Close sidebar when clicking anywhere outside it
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        open &&
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open, onClose]);

  // Close sidebar when navigating to another page
  const handleNavigate = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <aside
      ref={sidebarRef}
      className={`sidebar ${open ? "open" : ""}`}
    >
      <h2>InterviewAI</h2>

      <div className="menu-title">Main Menu</div>

      <div className="menu">

        {/* Home */}
        <div
          className={`menu-item ${
            location.pathname === "/" ? "active" : ""
          }`}
          onClick={() => handleNavigate("/")}
        >
          <House size={20} />
          <span>Home</span>
        </div>

        {/* Interview */}
        <div
          className={`menu-item ${
            location.pathname === "/interview" ? "active" : ""
          }`}
          onClick={() => handleNavigate("/interview")}
        >
          <Mic size={20} />
          <span>Interview</span>
        </div>

        {/* Analytics */}
        <div
          className={`menu-item ${
            location.pathname === "/analytics" ||
            location.pathname.startsWith("/analytics/")
              ? "active"
              : ""
          }`}
          onClick={() => handleNavigate("/analytics")}
        >
          <BarChart3 size={20} />
          <span>Analytics</span>
        </div>

      </div>
      

      <div
        className={`menu-item ${
          location.pathname === "/conversation-history" ? "active" : ""
        }`}
        onClick={() => navigate("/conversation-history")}
      >
        <FileText size={20} />
        <span>Conversation History</span>
      </div>


      <div className="menu-title general">
        General
      </div>

      <div className="menu">

        {/* FAQ */}
        <div
          className={`menu-item ${
            location.pathname === "/faq" ? "active" : ""
          }`}
          onClick={() => handleNavigate("/faq")}
        >
          <HelpCircle size={20} />
          <span>FAQ</span>
        </div>

        {/* Contact */}
        <div
          className={`menu-item ${
            location.pathname === "/contact" ? "active" : ""
          }`}
          onClick={() => handleNavigate("/contact")}
        >
          <Mail size={20} />
          <span>Contact Us</span>
        </div>

      </div>
    </aside>
  );
}