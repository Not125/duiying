import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Lab from "./pages/Lab";
import Index from "./pages/Index";
import Talk from "./pages/Talk";
import Walk from "./pages/Walk";
import Reflect from "./pages/Reflect";
import Soothe from "./pages/Soothe";
import Timeline from "./pages/Timeline";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/talk" element={<Talk />} />
          <Route path="/walk" element={<Walk />} />
          <Route path="/reflect" element={<Reflect />} />
          <Route path="/rest" element={<Soothe />} />
          <Route path="/timeline" element={<Timeline />} />
          {/* 旧路由兜底 */}
          <Route path="/confirm" element={<Navigate to="/" replace />} />
          <Route path="/categorize" element={<Navigate to="/" replace />} />
          <Route path="/companion" element={<Navigate to="/walk" replace />} />
          <Route path="/soothe" element={<Navigate to="/rest" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
