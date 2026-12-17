import { useEffect, useState } from 'react';
import './LeaveRequest.css';

async function callLeave(url, options = {}) {
  const response = await fetch(url, { credentials: 'include', ...options });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || `Request failed (${response.status}).`);
  return json;
}

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
};
const format = date => date ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
}) : '—';

export default function LeaveRequest({ onOpenHistory }) {
  const [year, setYear] = useState(Number(today().slice(0,4)));
  const [balances, setBalances] = useState([]);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [duration, setDuration] = useState('full_day');
  const [notes, setNotes] = useState('');
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    callLeave(`/api/leave/options?year=${year}`)
      .then(data => {
        if (!cancelled) {
          setBalances(data.balances);
          setLeaveTypeId(current => data.balances.some(x => x.id === current && x.hasEntitlement)
            ? current : (data.balances.find(x => x.hasEntitlement)?.id || ''));
        }
      })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [year]);

  const balance = balances.find(b => b.id === leaveTypeId);
  const update = set => e => { set(e.target.value); setPreview(null); setError(''); setNotice(''); };
  const payload = { leaveTypeId, startDate, endDate: endDate || startDate, duration, notes };

  async function review(event) {
    event.preventDefault();
    setError(''); setNotice(''); setPreview(null); setBusy(true);
    try {
      const data = await callLeave('/api/leave/preview', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      });
      setPreview(data);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (!preview) return;
    if (!window.confirm(`Submit ${preview.requestedDays} day(s) of leave for manager review?`)) return;
    setError(''); setNotice(''); setBusy(true);
    try {
      const saved = await callLeave('/api/leave/requests', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      });
      setNotice(saved.message + ' Status: Pending.');
      setPreview(null);
      setStartDate(''); setEndDate(''); setNotes(''); setDuration('full_day');
      const latest = await callLeave(`/api/leave/options?year=${year}`);
      setBalances(latest.balances);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="lv-page">
      <div className="ed-heading">
        <h1>Request Leave</h1>
        <p>Check dates and available leave, then submit for manager review</p>
      </div>
      {error && <p className="lv-alert lv-error" role="alert">{error}</p>}
      {notice && <div className="lv-alert lv-success" role="status">{notice}{onOpenHistory && <button type="button" onClick={onOpenHistory}>View My Leave →</button>}</div>}
      <section className="ed-card lv-nl-card">
        <div className="lv-title"><h2>Describe leave in plain English</h2><span className="lv-coming">Planned for a later sprint</span></div>
        <label className="lv-label">Your request (optional note)
          <textarea value={notes} onChange={update(setNotes)} maxLength={1000} rows={2} placeholder="Example: Family appointment on Monday. Use the date fields below to confirm exact dates." />
        </label>
        <p className="lv-hint">Automatic natural-language date interpretation is not available in Sprint 1. Enter and verify the dates below.</p>
      </section>
      <div className="lv-two-cols">
        <form className="ed-card lv-details" onSubmit={review}>
          <h2>Review leave details</h2>
          <div className="lv-form-grid">
            <label className="lv-label">Leave type
              <select required value={leaveTypeId} onChange={update(setLeaveTypeId)} disabled={loading}>
                <option value="">Select available leave type</option>
                {balances.map(b => <option key={b.id} value={b.id} disabled={!b.hasEntitlement}>{b.name}{!b.hasEntitlement ? ' (not allocated)' : ''}</option>)}
              </select>
            </label>
            <label className="lv-label">Duration
              <select value={duration} onChange={update(setDuration)}>
                <option value="full_day">Full day(s)</option>
                <option value="morning">Half day — morning</option>
                <option value="afternoon">Half day — afternoon</option>
              </select>
            </label>
            <label className="lv-label">Start date
              <input type="date" required min={today()} value={startDate} onChange={e => {
                setStartDate(e.target.value); setPreview(null); setError(''); setNotice('');
                if (e.target.value) setYear(Number(e.target.value.slice(0,4)));
              }} />
            </label>
            <label className="lv-label">End date
              <input type="date" required min={startDate || today()} value={endDate} onChange={update(setEndDate)} />
            </label>
          </div>
          <p className="lv-hint">For a half-day request, choose the same start and end date. Working hours use Sri Lanka time for this demo.</p>
          <button className="ed-button ed-button-outline lv-full-button" type="submit" disabled={busy || loading || !leaveTypeId}>
            {busy ? 'Checking...' : 'Check request and balance'}
          </button>
          {preview && (
            <div className="lv-preview" aria-live="polite">
              <h3>Confirmed request preview</h3>
              <p><strong>{balance?.name}</strong> · {format(startDate)}{endDate !== startDate ? ` – ${format(endDate)}` : ''}</p>
              <p>Duration: <strong>{preview.requestedDays} day(s)</strong> · Available before request: <strong>{preview.balance.availableToRequest} day(s)</strong></p>
              <button className="ed-button ed-button-primary lv-full-button" type="button" onClick={submit} disabled={busy}>
                {busy ? 'Submitting...' : 'Confirm & submit for approval'}
              </button>
            </div>
          )}
        </form>
        <section className="ed-card lv-checks">
          <h2>Automatic checks</h2>
          <p className="lv-check-row"><span>✓</span> Leave allocation: {balance?.hasEntitlement ? `${balance.availableToRequest} day(s) available to request` : 'Not allocated'}</p>
          <p className="lv-check-row"><span>✓</span> Weekends and recorded holidays excluded during review</p>
          <p className="lv-check-row"><span>✓</span> Personal overlapping requests checked</p>
          <p className="lv-check-row lv-muted-check"><span>!</span> Team coverage check requires manager review</p>
          {preview && <div className="lv-validated"><strong>Pre-submission checks passed</strong><p>{preview.checks.workingDays}</p></div>}
          <hr />
          <p className="lv-hint">A manager must approve or reject the request. Pending requests appear under My Leave. Client-specific policy rules need confirmation by HR.</p>
        </section>
      </div>
    </section>
  );
}
