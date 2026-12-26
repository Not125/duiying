import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initAnonymousAuth } from "./lib/anon";

const root = createRoot(document.getElementById("root")!);

initAnonymousAuth()
  .catch((err) => {
    console.error("匿名会话初始化失败", err);
  })
  .finally(() => {
    root.render(<App />);
  });
