import "../styles/globals.css";

import { Routes, Route, BrowserRouter } from "react-router-dom";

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

export function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* PUBLIC ROUTE */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />cd 
        {/* PROTECTED ROUTES */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>

            <Route path="/" element={<Home />} />

            <Route path="/interview" element={<Form />} />

            <Route
              path="/interview/:id"
              element={<Interview />}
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
    </BrowserRouter>
  );
}

export default App;