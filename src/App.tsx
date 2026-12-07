import { Routes, Route, Navigate } from "react-router-dom";
import Home from "@/pages/Home";
import SignIn from "@/pages/SignIn";
import SignUp from "@/pages/SignUp";
import { BackendSync } from "@/components/study-assistant/backend-sync";

export default function App() {
  return (
    <>
      <BackendSync />
      <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      {/* Unknown URL -> back to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
