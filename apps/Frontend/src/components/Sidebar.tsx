import { BarChart3, HelpCircle, History, House, LogOut, Mail, Video } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "@/lib/session";

const links = [
  { to: "/home", label: "Home", icon: House },
  { to: "/interview", label: "Interview", icon: Video },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/conversation-history", label: "History", icon: History },
  { to: "/faq", label: "FAQ", icon: HelpCircle },
  { to: "/contact", label: "Contact", icon: Mail },
];

export default function Sidebar() {
  const navigate = useNavigate();

  function logout() {
    signOut();
    navigate("/");
  }

  return (
    <nav className="rail" aria-label="Main">
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to}>
          <Icon size={20} aria-hidden />
          <span>{label}</span>
        </NavLink>
      ))}
      <button type="button" className="rail-logout" onClick={logout}>
        <LogOut size={20} aria-hidden />
        <span>Log out</span>
      </button>
    </nav>
  );
}
