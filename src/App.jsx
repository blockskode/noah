import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Select from "./pages/Select";
import SelectPersona from "./pages/SelectPersona";
import SelectVehicle from "./pages/SelectVehicle";
import Game from "./pages/Game";
import Leaderboard from "./pages/Leaderboard";
import RequireAuth from "./components/RequireAuth";
import { useAuth } from "./context/AuthContext";

function IndexRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="page">Loading...</div>;
  }
  return <Navigate to={user ? "/select/persona" : "/login"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<IndexRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/select"
          element={
            <RequireAuth>
              <Select />
            </RequireAuth>
          }
        />
        <Route
          path="/select/persona"
          element={
            <RequireAuth>
              <SelectPersona />
            </RequireAuth>
          }
        />
        <Route
          path="/select/vehicle"
          element={
            <RequireAuth>
              <SelectVehicle />
            </RequireAuth>
          }
        />
        <Route
          path="/game"
          element={
            <RequireAuth>
              <Game />
            </RequireAuth>
          }
        />
        <Route
          path="/leaderboard"
          element={
            <RequireAuth>
              <Leaderboard />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
