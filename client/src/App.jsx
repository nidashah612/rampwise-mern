import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { RequireAuth, useAuth } from './auth.jsx';
import FindRoutes from './pages/FindRoutes.jsx';
import TripPlanner from './pages/TripPlanner.jsx';
import MyRoutes from './pages/MyRoutes.jsx';
import Summary from './pages/Summary.jsx';
import Admin from './pages/Admin.jsx';
import AuthForm from './pages/AuthForm.jsx';
import Status from './components/Status.jsx';

// Only the theme is kept in localStorage (as in Assignment 2); never tokens or user data.
function useTheme() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('rampwise-theme') || 'light'; } catch { return 'light'; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('rampwise-theme', theme); } catch { /* storage unavailable */ }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))];
}

export default function App() {
  const { user, logout } = useAuth();
  const [theme, toggleTheme] = useTheme();

  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand">RampWise</Link>
          <nav aria-label="Main">
            <NavLink to="/" end>Find routes</NavLink>
            <NavLink to="/trip">Trip planner</NavLink>
            <NavLink to="/summary">Summary</NavLink>
            {user && <NavLink to="/mine">My routes</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <div className="user-area">
            <button type="button" className="btn btn-small" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            {user ? (
              <>
                <span className="who">{user.name}{user.role === 'admin' && <span className="tag">Admin</span>}</span>
                <button type="button" className="btn btn-small" onClick={logout}>Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <NavLink to="/register">Register</NavLink>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main" tabIndex="-1">
        <Routes>
          <Route path="/" element={<FindRoutes />} />
          <Route path="/trip" element={<TripPlanner />} />
          <Route path="/summary" element={<Summary />} />
          <Route path="/mine" element={<RequireAuth><MyRoutes /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
          <Route path="/login" element={<AuthForm mode="login" />} />
          <Route path="/register" element={<AuthForm mode="register" />} />
          <Route path="*" element={<Status kind="error" message="Page not found." />} />
        </Routes>
      </main>
      <footer className="site-footer">RampWise · Assignment 3 · Nida Shah (507819)</footer>
    </>
  );
}
