import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { resolveSession } from "./api";
import { App } from "./App";
import { ParchiPage } from "./components/ParchiPage";
import "./styles.css";

const session = resolveSession();
const isParchi = window.location.pathname.replace(/\/+$/, "") === "/parchi";

createRoot(document.getElementById("root")!).render(
  <StrictMode>{isParchi ? <ParchiPage session={session} /> : <App session={session} />}</StrictMode>,
);
