import "../styles/globals.css";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Form } from "./components/Form";
import { Interview } from "./components/Interview";
import { Result } from "./components/Result";
import { useState } from "react";
import { Toaster } from "sonner";
import { BrowserRouter, Routes, Route } from "react-router";
export function App() {
  const [page, setPage] = useState <"form" | "interview" | "result" > ("form");
  return (
     <BrowserRouter>
      <Routes>
        <Route path="/" element={<Form />} />
        <Route path="/interview/:id" element={<Interview />} />
        <Route path="/result/:id" element={<Result />} />
      </Routes>

      <Toaster />
    </BrowserRouter>
  );
}

export default App;
