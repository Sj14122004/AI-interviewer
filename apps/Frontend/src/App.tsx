import "../styles/globals.css";

import {
  Routes,
  Route,
  BrowserRouter,
  useLocation,
} from "react-router-dom";

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";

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


function AppRoutes() {
  const location = useLocation();

  const isInterviewPage =
    location.pathname.startsWith("/interview/");

  return (
    <Routes>

      {/* ============================= */}
      {/* PUBLIC ROUTES */}
      {/* ============================= */}

      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/register"
        element={<Register />}
      />


      {/* ============================= */}
      {/* PROTECTED ROUTES */}
      {/* ============================= */}

      <Route element={<ProtectedRoute />}>

        {/* ============================= */}
        {/* INTERVIEW PAGE */}
        {/* No Layout / Navbar */}
        {/* ============================= */}

        <Route
          path="/interview/:id"
          element={<Interview />}
        />


        {/* ============================= */}
        {/* NORMAL PAGES */}
        {/* Layout + Navbar */}
        {/* ============================= */}

        <Route
          element={
            !isInterviewPage ? <Layout /> : undefined
          }
        >

          <Route
            path="/"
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

          <Route
            path="/faq"
            element={<Faq />}
          />

          <Route
            path="/contact"
            element={<Contact />}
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
    </BrowserRouter>
  );
}


export default App;