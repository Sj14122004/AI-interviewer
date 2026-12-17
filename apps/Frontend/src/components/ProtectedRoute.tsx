import { Navigate, Outlet, useLocation } from "react-router-dom";
import { isSignedIn } from "@/lib/session";

export default function ProtectedRoute() {
  const { pathname } = useLocation();

  if (!isSignedIn()) {
    return <Navigate to="/login" replace state={{ from: pathname }} />;
  }

  return <Outlet />;
}
