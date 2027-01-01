import { Routes, Route, Navigate, NavLink, useLocation, useNavigate } from "react-router-dom";
import { auth } from "./api.js";
import { Icon, Logo, ThemeToggle } from "./ui.jsx";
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
  const { pathname } = useLocation();
  const logout = () => {
    auth.clear();
    navigate("/login");
  };
  // "Monitors" stays highlighted on a monitor's detail page too
  const monitorsActive = pathname === "/" || pathname.startsWith("/monitors");

  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <Logo />
          <nav className="nav-links">
            <NavLink to="/" end className={monitorsActive ? "active" : ""}>Monitors</NavLink>
            <NavLink to="/incidents">Incidents</NavLink>
            <a href={`/status/${auth.user?.id}`} target="_blank" rel="noreferrer">
              Status page <Icon name="globe" size={14} />
            </a>
          </nav>
          <span className="spacer" />
          <span className="user-chip">{auth.user?.email}</span>
          <ThemeToggle />
          <button className="btn ghost sm" onClick={logout}>Log out</button>
        </div>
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
