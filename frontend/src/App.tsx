import { Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider } from "./auth/useAuth";
import AppShell from "./components/AppShell";
import FocusLayout from "./components/FocusLayout";
import RequireAuth from "./components/RequireAuth";
import ActiveOrderPage from "./pages/ActiveOrderPage";
import CallSpotPage from "./pages/CallSpotPage";
import HistoryPage from "./pages/HistoryPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import ProfilePage from "./pages/ProfilePage";
import RegisterPage from "./pages/RegisterPage";
import TopUpPage from "./pages/TopUpPage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* App shell (bottom nav + top bar) for the day-to-day pages */}
        <Route element={<AppShell />}>
          <Route index element={<RequireAuth><HomePage /></RequireAuth>} />
          <Route path="history" element={<RequireAuth><HistoryPage /></RequireAuth>} />
          <Route path="profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="topup" element={<RequireAuth><TopUpPage /></RequireAuth>} />
        </Route>

        {/* Full-bleed focused flows */}
        <Route element={<FocusLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="call" element={<CallSpotPage />} />
          <Route
            path="order/:id"
            element={<RequireAuth><ActiveOrderPage /></RequireAuth>}
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
