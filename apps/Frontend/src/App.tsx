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

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";

import Landing from "./components/Landing";
import Home from "./components/Home";
import { Form } from "./components/Form";
import { Interview } from "./components/Interview";
import { Result } from "./components/Result";

import Faq from "./components/Faq";
import Contact from "./components/Contact";

import Analytics from "./components/Analytics";
import AnalyticsDetail from "./components/AnalyticsDetail";

import ConversationHistory from "./components/ConversationHistory";
import ConversationDetail from "./components/ConversationDetail";

import Login from "./components/Login";
import Register from "./components/Register";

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
      <AppRoutes />
      <Toaster richColors position="top-center" />
    </BrowserRouter>
  );
}


export default App;