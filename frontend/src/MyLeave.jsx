import { useEffect, useState } from 'react';
import './LeaveRequest.css';

const todayYear = new Date().getFullYear();
const fmt = n => Number(n).toFixed(2);

export default function MyLeave({ onRequestLeave }) {
  const [year, setYear] = useState(todayYear);
  const [balances, setBalances] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    Promise.all([
      fetch(`/api/leave/options?year=${year}`, { credentials: 'include' }),
      fetch('/api/leave/history', { credentials: 'include' })
    ]).then(async ([a, b]) => {
      const [options, history] = await Promise.all([a.json(), b.json()]);
      if (!a.ok) throw new Error(options.message || 'Could not load balances.');
      if (!b.ok) throw new Error(history.message || 'Could not load leave history.');
      if (active) { setBalances(options.balances); setRequests(history.requests); }
    }).catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [year]);

  return (
    <section className="lv-page">
      <div className="ed-heading"><h1>My Leave</h1><p>View your leave balance and request history</p></div>
      <div className="lv-history-actions">
        <label>Calendar year <select value={year} onChange={e => setYear(Number(e.target.value))}>
          {[todayYear - 1, todayYear, todayYear + 1].map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <button type="button" className="ed-button ed-button-primary" onClick={onRequestLeave}>+ Request leave</button>
      </div>
      {error && <p className="lv-alert lv-error" role="alert">{error}</p>}
      <section className="ed-card lv-history-card"><h2>Leave balances — {year}</h2>
        <div className="lv-balance-grid">
          {loading ? <p>Loading balances...</p> : balances.length === 0 ? <p>No leave types configured.</p> :
            balances.map(b => <div className="lv-balance-card" key={b.id}>
              <p>{b.name}</p><strong>{b.hasEntitlement ? fmt(b.remainingDays) : '—'}</strong>
              <span>Days remaining (approved leave deducted)</span>
              <small>{b.hasEntitlement ? `Pending: ${fmt(b.pendingDays)} · Available to request: ${fmt(b.availableToRequest)}` : 'Not allocated for this year'}</small>
            </div>)}
        </div>
      </section>
      <section className="ed-card lv-history-card"><h2>Leave request history</h2>
        <div className="ed-table-scroll"><table className="ed-table lv-history-table"><thead>
          <tr><th>Leave type</th><th>Dates</th><th>Days</th><th>Status</th></tr>
        </thead><tbody>
          {loading ? <tr><td colSpan="4" className="ed-empty-table">Loading history...</td></tr> :
            requests.length === 0 ? <tr><td colSpan="4" className="ed-empty-table">No leave requests yet.</td></tr> :
              requests.map(r => <tr key={r.id}>
                <td><strong>{r.leaveType}</strong>{r.notes && <small className="lv-subtext">{r.notes}</small>}</td>
                <td>{r.startDate}{r.endDate !== r.startDate ? ` – ${r.endDate}` : ''}</td>
                <td>{fmt(r.requestedDays)}</td>
                <td><span className={`lv-status lv-status-${r.status}`}>{r.status}</span>{r.reviewComment && <small className="lv-subtext">Manager: {r.reviewComment}</small>}</td>
              </tr>)}
        </tbody></table></div>
      </section>
      <p className="lv-hint">Demo allocation and policy data must be confirmed with the client before real deployment.</p>
    </section>
  );
}
