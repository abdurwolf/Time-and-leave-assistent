import { useEffect, useState } from 'react';
import Login from './Login.jsx';
import EmployeeDashboard from './EmployeeDashboard.jsx';
import ManagerDashboard from './ManagerDashboard.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const response = await fetch('/api/auth/me', { credentials: 'include' });
        if (response.status === 401) return;
        if (!response.ok) throw new Error('Session check failed');
        const data = await response.json();
        if (active) setUser(data.user);
      } catch {
        if (active) setError('Unable to check your session. Check that the backend is running.');
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    checkSession();
    return () => { active = false; };
  }, []);

  async function handleLogout() {
    setError('');
    setLoggingOut(true);
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Logout failed. Please try again.');
      setUser(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoggingOut(false);
    }
  }

  if (checkingSession) {
    return <main className="loading-screen">Checking your login session...</main>;
  }

  if (!user) {
    return (
      <>
        {error && <p className="session-warning" role="alert">{error}</p>}
        <Login onLogin={(signedInUser) => { setError(''); setUser(signedInUser); }} />
      </>
    );
  }

  const roles = user.roles || [];

  if (roles.includes('Manager')) {
    return (
      <ManagerDashboard
        user={user}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        error={error}
      />
    );
  }

  return (
    <EmployeeDashboard
      user={user}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      error={error}
    />
  );
}
