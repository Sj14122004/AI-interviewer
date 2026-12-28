import "../styles/globals.css";
import "../styles/theme.css";
import "../styles/landing.css";
import "../styles/Interview.css";

import {
  Routes,
  Route,
  BrowserRouter,
} from "react-router-dom";

import { Toaster } from "sonner";

import { lazy, Suspense } from "react";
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

import { loadMedia } from "@/lib/media";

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

      <Route element={<Layout />}>
        <Route path="/faq" element={<Faq />} />
        <Route path="/contact" element={<Contact />} />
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
      {/* Nothing is drawn for the moment a page's file takes to arrive. */}
      <Suspense fallback={null}>
        <AppRoutes />
      </Suspense>
      <Toaster richColors position="top-center" />
    </BrowserRouter>
  );
}


export default App;