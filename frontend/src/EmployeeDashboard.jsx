import { useState } from 'react';
import './EmployeeDashboard.css';
import WeeklyTimesheet from './WeeklyTimesheet.jsx';
import LeaveRequest from './LeaveRequest.jsx';
import MyLeave from './MyLeave.jsx';

const navigation = [
  { key: 'Dashboard', label: 'Dashboard' },
  { key: 'Timesheets', label: 'Timesheets' },
  { key: 'Review Suggestions', label: 'Review Suggestions' },
  { key: 'Request Leave', label: 'Request Leave' },
  { key: 'My Leave', label: 'My Leave' },
  { key: 'My Tasks', label: 'My Tasks' },
  { key: 'Profile & Privacy', label: 'Profile & Privacy' },
  { key: 'Notifications', label: 'Notifications' },
];

const metrics = [
  { label: 'Hours this week', value: '—', description: 'Timesheet data not connected' },
  { label: 'Timesheets', value: '—', description: 'Approval status coming soon' },
  { label: 'Annual leave', value: '—', description: 'Open My Leave to view your live balance' },
  { label: 'Tasks due soon', value: '—', description: 'Task data not connected' }
];

export default function EmployeeDashboard({ user, onLogout, loggingOut, error }) {
  const [activePage, setActivePage] = useState('Dashboard');

  function goTo(page) {
    setActivePage(page);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="ed-app">
      <aside className="ed-sidebar" aria-label="Employee navigation">
        <div className="ed-sidebar-brand">
          <img src="/surge-logo.webp" alt="Surge" />
          <span>Time &amp; Leave</span>
        </div>
        <div className="ed-nav-heading">EMPLOYEE</div>
        <nav className="ed-navigation" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              key={item.key}
              type="button"
              className={'ed-nav-item' + (activePage === item.key ? ' ed-nav-active' : '')}
              aria-current={activePage === item.key ? 'page' : undefined}
              onClick={() => goTo(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="ed-sidebar-footer">Smart Time &amp; Leave Assistant</div>
      </aside>

      <div className="ed-main-area">
        <header className="ed-topbar">
          <div className="ed-topbar-brand">Smart Time &amp; Leave Assistant</div>
          <div className="ed-account-actions">
            <span className="ed-user-name">{user.name} <span className="ed-user-role">· Employee</span></span>
            <button type="button" onClick={onLogout} disabled={loggingOut} className="ed-logout">
              {loggingOut ? 'Logging out...' : 'Log Out'}
            </button>
          </div>
        </header>

        <main className="ed-content">
          {error && <p className="ed-error" role="alert">{error}</p>}
          {activePage === 'Dashboard' ? (
            <>
              <div className="ed-heading">
                <h1>Employee Dashboard</h1>
                <p>Working hours, leave balances, assigned tasks and deadlines</p>
              </div>

              <div className="ed-metrics" aria-label="Employee summary">
                {metrics.map((metric) => (
                  <section className="ed-metric" key={metric.label}>
                    <p className="ed-metric-label">{metric.label}</p>
                    <strong className="ed-metric-value">{metric.value}</strong>
                    <p className="ed-metric-description">{metric.description}</p>
                  </section>
                ))}
              </div>

              <div className="ed-main-grid">
                <section className="ed-card ed-work-card">
                  <div className="ed-card-title-row">
                    <h2>My work this week</h2>
                    <button type="button" className="ed-text-link" onClick={() => goTo('Timesheets')}>
                      View timesheets <span aria-hidden="true">→</span>
                    </button>
                  </div>
                  <div className="ed-table-scroll">
                    <table className="ed-table">
                      <thead>
                        <tr><th scope="col">Day</th><th scope="col">Project</th><th scope="col">Hours</th><th scope="col">Status</th></tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td colSpan="4" className="ed-empty-table">
                            Weekly time entries will appear here after the timesheet API is connected.
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="ed-work-actions">
                    <button type="button" className="ed-button ed-button-outline" onClick={() => goTo('Review Suggestions')}>Review suggestions</button>
                    <button type="button" className="ed-button ed-button-primary" onClick={() => goTo('Timesheets')}>Add time entry</button>
                  </div>
                </section>

                <section className="ed-card ed-quick-actions">
                  <h2>Quick actions</h2>
                  <div className="ed-action-list">
                    <button type="button" className="ed-button ed-button-primary" onClick={() => goTo('Request Leave')}>Request leave</button>
                    <button type="button" className="ed-button ed-button-outline" onClick={() => goTo('My Leave')}>View leave balance</button>
                    <button type="button" className="ed-button ed-button-outline" onClick={() => goTo('My Tasks')}>View assigned tasks</button>
                    <button type="button" className="ed-button ed-button-outline" onClick={() => goTo('Notifications')}>Open announcements</button>
                  </div>
                </section>
              </div>

              <section className="ed-card ed-reminders">
                <h2>Upcoming leave / reminders</h2>
                <p>Leave dates and timesheet reminders will appear here when the relevant features are connected.</p>
              </section>
            </>
          ) : activePage === 'Timesheets' ? (
            <WeeklyTimesheet onReviewSuggestions={() => goTo('Review Suggestions')} />
          ) : activePage === 'Request Leave' ? (
            <LeaveRequest onOpenHistory={() => goTo('My Leave')} />
          ) : activePage === 'My Leave' ? (
            <MyLeave onRequestLeave={() => goTo('Request Leave')} />
          ) : (
            <section className="ed-card ed-placeholder">
              <p className="ed-overline">EMPLOYEE WORKSPACE</p>
              <h1>{activePage}</h1>
              <p>This screen is not implemented yet. We’ll build it from its approved wireframe in the next Sprint 1 tasks.</p>
              <button type="button" className="ed-button ed-button-primary" onClick={() => goTo('Dashboard')}>
                Back to dashboard
              </button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
