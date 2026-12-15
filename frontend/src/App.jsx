import { useEffect, useState } from 'react';

const milestones = [
  { id: 'S1-01', name: 'Repository and application setup', phase: 'In progress' },
  { id: 'S1-02', name: 'PostgreSQL database schema', phase: 'Next step' },
  { id: 'S1-03', name: 'Authentication and role permissions', phase: 'Planned' },
  { id: 'S1-04–07', name: 'Employee timesheets and leave approvals', phase: 'Planned' },
  { id: 'S1-08–12', name: 'Testing, dashboards and demo', phase: 'Planned' }
];

export default function App() {
  const [apiState, setApiState] = useState('Checking API…');
  useEffect(() => {
    let mounted = true;
    fetch('/api/health')
      .then((response) => {
        if (!response.ok) throw new Error('API returned an error');
        return response.json();
      })
      .then((data) => { if (mounted) setApiState(data.status === 'ok' ? 'Connected' : 'Unexpected response'); })
      .catch(() => { if (mounted) setApiState('Backend not running'); });
    return () => { mounted = false; };
  }, []);

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand"><span className="mark">G8</span><span>Smart Time & Leave Assistant</span></div>
        <span className="label">Surge Global · Group 8</span>
      </header>
      <main className="container">
        <div className="eyebrow">SPRINT 1 · APPLICATION FOUNDATION</div>
        <h1>One place for smarter time and leave management.</h1>
        <p className="intro">This is our starter application. Login, timesheets, leave requests and manager decisions will be implemented as we complete the Sprint 1 backlog.</p>
        <section className="statusrow">
          <div className="status"><span className="dot" /> Backend API: <strong>{apiState}</strong></div>
          <div className="status secondary">Stage: Project setup</div>
        </section>
        <section className="panel">
          <h2>Sprint 1 development milestones</h2>
          <div className="milestones">
            {milestones.map((item) => (
              <div className="milestone" key={item.id}>
                <span className="code">{item.id}</span>
                <span className="milestone-title">{item.name}</span>
                <span className="phase">{item.phase}</span>
              </div>
            ))}
          </div>
        </section>
        <p className="disclaimer">Demo foundation only. No real user accounts, leave records or working-hour data are stored yet.</p>
      </main>
      <footer>COMP50074 · Professional Practice and Project Management</footer>
    </div>
  );
}
