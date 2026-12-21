import React from "react";
import { createRoot } from "react-dom/client";
import HomePage from "./pages/_index";
import "./base.css";

const root = document.getElementById("root");
if (!root) throw new Error("Elemento raiz não encontrado.");
createRoot(root).render(
  <React.StrictMode>
    <HomePage />
  </React.StrictMode>
);