import "@ride/ui/styles.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import App from "./App";

// Global error handlers to catch any unhandled errors
window.addEventListener("error", (event) => {
  console.error("[Global Error]", event.error || event.message, event.filename, event.lineno, event.colno);
});

window.addEventListener("unhandledrejection", (event) => {
  console.error("[Unhandled Rejection]", event.reason);
});

// Apply dark theme to HTML element for CSS variables
document.documentElement.classList.add("dark");

console.log("[Renderer] Starting RIDE renderer...");
console.log("[Renderer] isDashboardWindow:", window.location.hash);

// Test if window.ride is available
console.log("[Renderer] window.ride:", window.ride);
console.log("[Renderer] window.ride.send:", window.ride?.send);
console.log("[Renderer] window.ride.logToFile:", window.ride?.logToFile);

// Send a message to main process to confirm renderer is alive
setTimeout(() => {
  console.log("[Renderer] Sending renderer-ready to main process");
  if (window.ride?.send) {
    console.log("[Renderer] window.ride.send exists, sending...");
    window.ride.send("renderer-ready", { timestamp: Date.now(), hash: window.location.hash });
  } else {
    console.error("[Renderer] window.ride.send is NOT available!");
    console.log("[Renderer] window.ride:", window.ride);
  }
  
  // Test logToFile
  if (window.ride?.logToFile) {
    console.log("[Renderer] window.ride.logToFile exists, testing...");
    window.ride.logToFile("TEST", "Renderer logToFile test");
  } else {
    console.error("[Renderer] window.ride.logToFile is NOT available!");
  }
}, 100);

// Simple test component
function TestApp() {
  console.log("[TestApp] Rendering test app");
  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      height: "100vh",
      background: "#171717",
      color: "#ededed",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    }}>
      <h1 style={{ color: "#ff5a1f", marginBottom: "16px" }}>RIDE Test App</h1>
      <p style={{ color: "#a1a1a1" }}>If you see this, React is rendering correctly!</p>
      <div style={{ marginTop: "24px", padding: "16px", background: "#1d1d1d", borderRadius: "8px", color: "#a1a1a1" }}>
        <p>Window location: {window.location.href}</p>
        <p>Hash: {window.location.hash}</p>
        <p>User Agent: {navigator.userAgent.substring(0, 100)}...</p>
      </div>
    </div>
  );
}

loader.config({ monaco });

// Apply dark theme to HTML element for CSS variables
document.documentElement.classList.add("dark");

console.log("[Renderer] Dark theme applied, starting React render...");

const isDashboardWindow = window.location.hash === "#dashboard";

console.log("[Renderer] Rendering React app, isDashboardWindow:", isDashboardWindow);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {isDashboardWindow ? <div>Dashboard</div> : <App />}
  </React.StrictMode>,
);

console.log("[Renderer] React render complete");