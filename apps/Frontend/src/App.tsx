import "../styles/globals.css";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Form } from "./components/Form";
import { Interview } from "./components/Interview";
import { Result } from "./components/Result";
import { useState } from "react";
import Layout from "./components/Layout";
import { Toaster } from "sonner";
import Home from "./components/Home";
import Faq from "./components/Faq";
import Contact from "./components/Contact";
import { BrowserRouter, Routes, Route } from "react-router-dom";
export function App() {
  const [page, setPage] = useState <"form" | "interview" | "result" > ("form");
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/interview" element={<Form />} />
          <Route path="/interview/:id" element={<Interview />} />
          <Route path="/result/:id" element={<Result />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/contact" element={<Contact />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
