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

// Registra o modo instalável no Safari/iPhone e em navegadores compatíveis.
// O service worker guarda somente a estrutura básica do app; mapas e APIs continuam online.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((error) => console.warn("Não foi possível ativar o modo instalável:", error));
  });
}