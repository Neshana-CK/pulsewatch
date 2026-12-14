import { Routes, Route, Navigate, NavLink, useNavigate } from "react-router-dom";
import { auth } from "./api.js";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import MonitorDetail from "./pages/MonitorDetail.jsx";
import Incidents from "./pages/Incidents.jsx";
import StatusPage from "./pages/StatusPage.jsx";

function Protected({ children }) {
  return auth.token ? children : <Navigate to="/login" replace />;
}

function Layout({ children }) {
  const navigate = useNavigate();
  const logout = () => {
    auth.clear();
    navigate("/login");
  };
  return (
    <>
      <header className="nav">
        <strong className="brand">PulseWatch</strong>
        <NavLink to="/">Monitors</NavLink>
        <NavLink to="/incidents">Incidents</NavLink>
        <a href={`/status/${auth.user?.id}`} target="_blank" rel="noreferrer">Public status page</a>
        <span className="spacer" />
        <span className="muted">{auth.user?.email}</span>
        <button className="btn ghost" onClick={logout}>Log out</button>
      </header>
      <main className="container">{children}</main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/status/:ownerId" element={<StatusPage />} />
      <Route path="/" element={<Protected><Layout><Dashboard /></Layout></Protected>} />
      <Route path="/monitors/:id" element={<Protected><Layout><MonitorDetail /></Layout></Protected>} />
      <Route path="/incidents" element={<Protected><Layout><Incidents /></Layout></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
