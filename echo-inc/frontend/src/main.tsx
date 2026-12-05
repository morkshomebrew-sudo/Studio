import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import AudiobookPage from "./pages/AudiobookPage.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import ProjectDashboard from "./pages/ProjectDashboard.tsx";
import ProjectEditor from "./pages/ProjectEditor.tsx";
import PublishPage from "./pages/PublishPage.tsx";
import RecordingPage from "./pages/RecordingPage.tsx";
import VoicesPage from "./pages/VoicesPage.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/project/:projectId" element={<ProjectDashboard />} />
        <Route path="/project/:projectId/write" element={<ProjectEditor />} />
        <Route path="/project/:projectId/chapter/:chapterId" element={<ProjectEditor />} />
        <Route path="/project/:projectId/voices" element={<VoicesPage />} />
        <Route path="/project/:projectId/voice/:voiceId" element={<VoicesPage />} />
        <Route path="/project/:projectId/record/:voiceId" element={<RecordingPage />} />
        <Route path="/project/:projectId/audiobook" element={<AudiobookPage />} />
        <Route path="/project/:projectId/publish" element={<PublishPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
