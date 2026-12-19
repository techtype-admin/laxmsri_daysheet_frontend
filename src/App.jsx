import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import Dashboard from "./pages/Dashboard.jsx";
import DailyEntrySheet from "./pages/DailEntrySheet.jsx";
import Reports from "./pages/Reports.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen w-full bg-[#7fa2bc] text-slate-900">
       

        <main className="w-full">
          <Routes>
            <Route path="/home" element={<Dashboard />} />
            <Route path="/" element={<DailyEntrySheet />} />
            <Route path="reports" element={<Reports/>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}