import "../styles/globals.css";
import "../styles/theme.css";
import "../styles/landing.css";
import "../styles/Interview.css";

import {
  Routes,
  Route,
  BrowserRouter,
  useLocation,
} from "react-router-dom";

import { Toaster } from "sonner";

import { lazy, Suspense, useEffect } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Landing from "./components/Landing";

// Each page is its own file, downloaded the first time it is opened. The
// landing page is part of the first download, since most visits start there.
const Home = lazy(() => import("./components/Home"));
const Form = lazy(() => import("./components/Form").then((m) => ({ default: m.Form })));
const Interview = lazy(() => import("./components/Interview").then((m) => ({ default: m.Interview })));
const Result = lazy(() => import("./components/Result").then((m) => ({ default: m.Result })));
const Faq = lazy(() => import("./components/Faq"));
const Contact = lazy(() => import("./components/Contact"));
const Analytics = lazy(() => import("./components/Analytics"));
const AnalyticsDetail = lazy(() => import("./components/AnalyticsDetail"));
const ConversationHistory = lazy(() => import("./components/ConversationHistory"));
const ConversationDetail = lazy(() => import("./components/ConversationDetail"));
const Login = lazy(() => import("./components/Login"));
const Register = lazy(() => import("./components/Register"));
const NotFound = lazy(() => import("./components/NotFound"));
const ForgotPassword = lazy(() => import("./components/AccountLinks").then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("./components/AccountLinks").then((m) => ({ default: m.ResetPassword })));
const VerifyEmail = lazy(() => import("./components/AccountLinks").then((m) => ({ default: m.VerifyEmail })));

// A new page opens at its top, as it would on any other website. Links to a
// section of a page, such as /#how, are left to scroll there.
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  useEffect(() => applyPageMeta(pathname), [pathname]);
  return null;
}

import { loadMedia } from "@/lib/media";
import { applyPageMeta } from "@/lib/pageMeta";

// Starts with the website, before anything is drawn. The welcome comes first
// because the robot speaks before the video plays.
loadMedia("welcome").catch(() => {});
loadMedia("demo-video").catch(() => {});

function AppRoutes() {
  return (
    <Routes>

      <Route
        path="/"
        element={<Landing />}
      />

      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/register"
        element={<Register />}
      />

      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />

      <Route element={<Layout />}>
        <Route path="/faq" element={<Faq />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route element={<ProtectedRoute />}>

        <Route
          path="/interview/:id"
          element={<Interview />}
        />

        <Route
          element={<Layout />}
        >

          <Route
            path="/home"
            element={<Home />}
          />

          <Route
            path="/interview"
            element={<Form />}
          />

          <Route
            path="/result/:id"
            element={<Result />}
          />

          <Route
            path="/analytics"
            element={<Analytics />}
          />

          <Route
            path="/analytics/:id"
            element={<AnalyticsDetail />}
          />

          <Route
            path="/conversation-history"
            element={<ConversationHistory />}
          />

          <Route
            path="/conversation-history/:id"
            element={<ConversationDetail />}
          />

        </Route>

      </Route>

    </Routes>
  );
}


export function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ErrorBoundary>
        {/* Nothing is drawn for the moment a page's file takes to arrive. */}
        <Suspense fallback={null}>
          <AppRoutes />
        </Suspense>
      </ErrorBoundary>
      <Toaster richColors position="top-center" />
    </BrowserRouter>
  );
}


export default App;