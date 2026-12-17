import { useEffect, useState } from 'react';
import './WeeklyTimesheet.css';

function isoDay(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function mondayOfCurrentWeek() {
  const now = new Date();
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  today.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  return isoDay(today);
}

function offsetDay(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDay(date);
}

function displayDate(iso, options = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
}

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'include', ...options });
  let body = {};
  try { body = await response.json(); } catch { /* Request may have failed before JSON was returned. */ }
  if (!response.ok) throw new Error(body.message || `Request failed (${response.status}).`);
  return body;
}

const initialWeek = mondayOfCurrentWeek();

export default function WeeklyTimesheet() {
  const [week, setWeek] = useState(initialWeek);
  const [sheet, setSheet] = useState({ status: 'draft', entries: [] });
  const [options, setOptions] = useState({ projects: [], tasks: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [entryFormOpen, setEntryFormOpen] = useState(false);
  const [workDate, setWorkDate] = useState(initialWeek);
  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [hours, setHours] = useState('1');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    let cancelled = false;
    api('/api/timesheets/options')
      .then(data => { if (!cancelled) setOptions(data); })
      .catch(err => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setNotice('');
    setEntryFormOpen(false);
    setWorkDate(week);
    api(`/api/timesheets?week=${encodeURIComponent(week)}`)
      .then(data => { if (!cancelled) setSheet(data); })
      .catch(err => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [week]);

  const editable = ['draft', 'rejected'].includes(sheet.status);
  const totalMinutes = sheet.entries.reduce((total, entry) => total + entry.minutesWorked, 0);
  const chosenTasks = options.tasks.filter(task => task.projectId === projectId);

  async function reloadWeek() {
    const updated = await api(`/api/timesheets?week=${encodeURIComponent(week)}`);
    setSheet(updated);
  }

  function changeWeek(days) {
    setProjectId('');
    setTaskId('');
    setWeek(current => offsetDay(current, days));
  }

  async function addEntry(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!projectId) return setError('Choose a project.');
    const minutesWorked = Math.round(Number(hours) * 60);
    if (!Number.isInteger(minutesWorked) || minutesWorked < 1 || minutesWorked > 1440) {
      return setError('Enter working hours between 0.25 and 24.');
    }
    setBusy(true);
    try {
      await api('/api/timesheets/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ week, workDate, projectId, taskId: taskId || null, minutesWorked, notes })
      });
      await reloadWeek();
      setHours('1');
      setNotes('');
      setTaskId('');
      setEntryFormOpen(false);
      setNotice('Manual time entry saved to PostgreSQL.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function deleteEntry(entryId) {
    if (!window.confirm('Delete this time entry?')) return;
    setBusy(true);
    setError('');
    try {
      await api(`/api/timesheets/entries/${encodeURIComponent(entryId)}`, { method: 'DELETE' });
      await reloadWeek();
      setNotice('Time entry deleted.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submitWeek() {
    if (!window.confirm('Submit this weekly timesheet for manager review? You cannot edit it after submission unless it is rejected.')) return;
    setBusy(true);
    setError('');
    try {
      await api('/api/timesheets/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ week })
      });
      await reloadWeek();
      setNotice('Weekly timesheet submitted for manager approval.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="ts-page">
      <div className="ed-heading">
        <h1>Weekly Timesheet</h1>
        <p>Record, correct and submit working hours</p>
      </div>

      <div className="ts-toolbar">
        <div className="ts-week-controls">
          <strong>Week: {displayDate(week)} – {displayDate(offsetDay(week, 6), { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
          <button type="button" className="ed-button ed-button-outline" onClick={() => changeWeek(-7)}>← Previous week</button>
          <button type="button" className="ed-button ed-button-outline" onClick={() => changeWeek(7)}>Next week →</button>
        </div>
        <button type="button" className="ed-button ed-button-primary" disabled={!editable || loading || busy} onClick={() => setEntryFormOpen(value => !value)}>
          {entryFormOpen ? 'Close entry form' : '+ Add manual entry'}
        </button>
      </div>

      {error && <p className="ts-alert ts-alert-error" role="alert">{error}</p>}
      {notice && <p className="ts-alert ts-alert-success" role="status">{notice}</p>}
      {sheet.status === 'rejected' && sheet.reviewComment && <p className="ts-alert ts-alert-error" role="status">Manager rejection reason: {sheet.reviewComment}</p>}

      {entryFormOpen && editable && (
        <form className="ed-card ts-add-form" onSubmit={addEntry}>
          <h2>Add manual time entry</h2>
          <div className="ts-form-grid">
            <label>Work date
              <input type="date" value={workDate} min={week} max={offsetDay(week, 6)} required onChange={e => setWorkDate(e.target.value)} />
            </label>
            <label>Project
              <select required value={projectId} onChange={e => { setProjectId(e.target.value); setTaskId(''); }}>
                <option value="">Select assigned project</option>
                {options.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label>Task (optional)
              <select value={taskId} disabled={!projectId} onChange={e => setTaskId(e.target.value)}>
                <option value="">No specific task</option>
                {chosenTasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </label>
            <label>Hours worked
              <input type="number" min="0.25" max="24" step="0.25" required value={hours} onChange={e => setHours(e.target.value)} />
            </label>
            <label className="ts-notes">Work notes (optional)
              <textarea maxLength={1000} rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Brief description of the work" />
            </label>
          </div>
          <button className="ed-button ed-button-primary" type="submit" disabled={busy || options.projects.length === 0}>
            {busy ? 'Saving...' : 'Save time entry'}
          </button>
          {options.projects.length === 0 && <p className="ts-muted">No active project assigned to your employee account. Ask the project manager to add one.</p>}
        </form>
      )}

      <section className="ed-card ts-table-card">
        <div className="ts-title-row"><h2>Weekly timesheet</h2><span className={`ts-status ts-status-${sheet.status}`}>{sheet.status === 'draft' ? 'Draft — not submitted' : sheet.status}</span></div>
        <div className="ed-table-scroll">
          <table className="ed-table ts-table">
            <thead><tr><th>Day</th><th>Project / task</th><th>Manual hours</th><th>Suggested hours</th><th>Entry type</th><th>Action</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="6" className="ed-empty-table">Loading weekly timesheet...</td></tr> :
                sheet.entries.length === 0 ? <tr><td colSpan="6" className="ed-empty-table">No entries yet. Add a manual entry for this week.</td></tr> :
                  sheet.entries.map(entry => (
                    <tr key={entry.entryId}>
                      <td>{displayDate(entry.workDate, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                      <td><strong>{entry.projectName}</strong>{entry.taskTitle && <span className="ts-task">{entry.taskTitle}</span>}{entry.notes && <span className="ts-task">{entry.notes}</span>}</td>
                      <td>{(entry.minutesWorked / 60).toFixed(2)}</td>
                      <td>—</td>
                      <td>{entry.source === 'manual' ? 'Manual' : 'Suggestion'}</td>
                      <td>{editable && <button type="button" disabled={busy} className="ts-delete" onClick={() => deleteEntry(entry.entryId)}>Delete</button>}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        <div className="ts-total"><span>Total working time</span><strong>{(totalMinutes / 60).toFixed(2)} hours</strong></div>
      </section>

      <div className="ts-bottom-grid">
        <section className="ed-card ts-suggestions">
          <h2>Activity-derived suggestions</h2>
          <p>Calendar, Jira and other AI-assisted suggestions are not part of the current Sprint 1 implementation.</p>
          <span className="ts-muted">Manual time entries remain fully available.</span>
        </section>
        <section className="ed-card ts-submit">
          <h2>Submission</h2>
          <p>Review your recorded hours before submitting.</p>
          <p className="ts-muted">Your manager reviews submitted timesheets. Rejected timesheets can be corrected and submitted again.</p>
          <button type="button" disabled={!editable || sheet.entries.length === 0 || busy || loading} className="ed-button ed-button-primary" onClick={submitWeek}>
            {busy ? 'Processing...' : 'Submit for manager approval'}
          </button>
          {!editable && <p className="ts-muted">This timesheet is locked while its status is {sheet.status}.</p>}
        </section>
      </div>
    </section>
  );
}
