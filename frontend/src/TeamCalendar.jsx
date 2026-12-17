import { useEffect, useMemo, useState } from 'react';
import './TeamCalendar.css';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

// UTC-only arithmetic avoids a browser timezone changing the chosen workweek.
function isoFromMs(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
function currentSriLankaISO() {
  const fields = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo', day: '2-digit', month: '2-digit', year: 'numeric'
  }).formatToParts(new Date());
  const values = Object.fromEntries(fields.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function mondayOf(iso) {
  const ms = Date.parse(`${iso}T00:00:00Z`);
  const weekday = new Date(ms).getUTCDay();
  return isoFromMs(ms - ((weekday + 6) % 7) * DAY_MS);
}
function moveWeek(iso, amount) {
  return isoFromMs(Date.parse(`${iso}T00:00:00Z`) + amount * 7 * DAY_MS);
}
function dateLabel(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
}
function weekDates(monday) {
  const start = Date.parse(`${monday}T00:00:00Z`);
  return Array.from({ length: 5 }, (_, i) => isoFromMs(start + i * DAY_MS));
}

export default function TeamCalendar({ onOpenInbox }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(currentSriLankaISO()));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPending, setShowPending] = useState(true);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/manager/calendar?weekStart=${encodeURIComponent(weekStart)}`, {
      credentials: 'include',
      signal: controller.signal
    })
      .then(async response => {
        const isJson = (response.headers.get('content-type') || '').includes('application/json');
        const body = isJson ? await response.json() : {};
        if (!response.ok) throw new Error(body.message || `Calendar request failed (${response.status}).`);
        return body;
      })
      .then(body => { if (alive) setData(body); })
      .catch(err => { if (alive && err.name !== 'AbortError') setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; controller.abort(); };
  }, [weekStart]);

  const days = useMemo(() => weekDates(weekStart), [weekStart]);
  const employees = data?.teamMembers ?? [];
  const leaveRequests = data?.leaveRequests ?? [];
  const recordedHolidays = data?.recordedHolidays ?? [];
  const approved = leaveRequests.filter(x => x.status === 'approved');
  const pending = leaveRequests.filter(x => x.status === 'pending');

  function eventsFor(employeeId, date) {
    return leaveRequests.filter(req => req.employeeId === employeeId &&
      req.startDate <= date && req.endDate >= date && (req.status === 'approved' || showPending));
  }

  return (
    <div className="tc-page">
      <div className="ed-heading">
        <h1>Team Availability Calendar</h1>
        <p>Approved leave, pending requests and team coverage visibility</p>
      </div>

      <div className="tc-summary" aria-label="Calendar summary">
        <div className="tc-metric"><span>Direct reports</span><strong>{data ? employees.length : '—'}</strong></div>
        <div className="tc-metric"><span>Approved leave records this week</span><strong>{data ? approved.length : '—'}</strong></div>
        <div className="tc-metric"><span>Pending leave records this week</span><strong>{data ? pending.length : '—'}</strong></div>
      </div>

      <section className="ed-card tc-card">
        <div className="tc-toolbar">
          <div>
            <h2>Team availability calendar</h2>
            <p className="tc-subtitle">Week: {dateLabel(weekStart)} – {dateLabel(days[4])}</p>
          </div>
          <div className="tc-actions">
            <button type="button" className="tc-week-btn" onClick={() => setWeekStart(moveWeek(weekStart, -1))} aria-label="Previous week">← Previous</button>
            <button type="button" className="tc-week-btn" onClick={() => setWeekStart(mondayOf(currentSriLankaISO()))}>This week</button>
            <button type="button" className="tc-week-btn" onClick={() => setWeekStart(moveWeek(weekStart, 1))} aria-label="Next week">Next →</button>
          </div>
        </div>
        <div className="tc-legend">
          <span><i className="tc-dot tc-dot-approved"/> Approved leave</span>
          <span><i className="tc-dot tc-dot-pending"/> Pending request</span>
          <span><i className="tc-dot tc-dot-clear"/> No recorded leave</span>
          <label><input type="checkbox" checked={showPending} onChange={e => setShowPending(e.target.checked)}/> Show pending requests</label>
        </div>
        {error && <p className="tc-error" role="alert">{error}</p>}
        {loading ? <p className="tc-loading">Loading calendar from PostgreSQL...</p> : data && (
          <div className="tc-scroll">
            <table className="tc-table">
              <thead><tr><th scope="col">Team member</th>{days.map((day, i) =>
                <th scope="col" key={day}><span>{WEEKDAYS[i]}</span><small>{dateLabel(day)}</small></th>
              )}</tr></thead>
              <tbody>{employees.length === 0 ? <tr><td colSpan={6} className="tc-empty">No employees assigned to this manager.</td></tr> :
                employees.map(employee => <tr key={employee.id}>
                  <th scope="row"><strong>{employee.name}</strong><small>{Number(employee.weeklyCapacityHours).toFixed(0)}h weekly capacity</small></th>
                  {days.map(day => {
                    const events = eventsFor(employee.id, day);
                    const holiday = recordedHolidays.filter(h => h.date === day);
                    return <td key={day}>
                      <div className="tc-day-events">
                        {events.length === 0 ? <span className="tc-cell tc-clear">No leave</span> :
                          events.map(leave => <span key={leave.id} className={`tc-cell tc-${leave.status}`} title={`${leave.leaveType} · ${leave.days} day(s) · ${leave.status}`}>
                            {leave.status === 'approved' ? 'Approved' : 'Pending'}
                            <small>{leave.leaveType}{leave.days === 0.5 ? ' · half-day' : ''}</small>
                          </span>)}
                        {holiday.length > 0 && <span className="tc-holiday" title={holiday.map(h => `${h.name}${h.region ? ` (${h.region})` : ''}`).join('; ')}>Recorded holiday *</span>}
                      </div>
                    </td>;
                  })}
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
        <p className="tc-disclaimer">“No leave” means no pending or approved leave is recorded for that day; it does not confirm attendance or capacity. * Holiday records may be region-specific; verify the applicable policy.</p>
      </section>

      <section className="ed-card tc-coverage">
        <div>
          <h2>Coverage and handover review</h2>
          {loading ? <p>Loading records...</p> : !data ? <p>Calendar records unavailable.</p> :
            pending.length > 0 ? <p><strong>{pending.length}</strong> pending leave request(s) overlap this week. Review team coverage and handovers before approval.</p> :
              <p>No pending leave requests overlap this workweek. Coverage and assigned workload still require a manager's manual review.</p>}
          <p className="tc-disclaimer">Automatic capacity conflicts, Jira tasks and handover assignments are not implemented in this Sprint 1 calendar.</p>
        </div>
        <button type="button" className="ed-button ed-button-primary" onClick={onOpenInbox}>Open approval inbox</button>
      </section>
    </div>
  );
}
