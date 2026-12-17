import { useEffect, useState } from 'react';
import './EmployeeDashboard.css';
import './ManagerDashboard.css';
import TeamCalendar from './TeamCalendar.jsx';

const navigation = ['Dashboard','Approval Inbox','Leave Decision','Timesheet Review','Team Calendar','Workload & Handover','Profile & Privacy','Notifications'];

async function request(path, options={}) {
  const response = await fetch(`/api/manager${path}`, {
    credentials:'include', ...options,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : {};
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`);
  return data;
}
function dateNice(value) { return value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}) : '—'; }
function hours(minutes) {return (Number(minutes || 0)/60).toFixed(2);}
function statusName(status) {return status === 'submitted' ? 'Submitted' : status === 'pending' ? 'Pending' : (status || '—').replace(/^./,x=>x.toUpperCase());}

export default function ManagerDashboard({user,onLogout,loggingOut,error:logoutError}) {
  const [page,setPage]=useState('Dashboard');
  const [inboxType,setInboxType]=useState('leaves');
  const [filter,setFilter]=useState('open');
  const [overview,setOverview]=useState(null);
  const [leaves,setLeaves]=useState([]);
  const [timesheets,setTimesheets]=useState([]);
  const [selected,setSelected]=useState(null);
  const [comment,setComment]=useState('');
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [detailLoading,setDetailLoading]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  async function load() {
    const [summary,l,t] = await Promise.all([
      request('/overview'),request('/leaves'),request('/timesheets')
    ]);
    setOverview(summary);
    setLeaves(l.requests ?? []);
    setTimesheets(t.timesheets ?? []);
  }
  useEffect(()=>{
    let live=true;
    Promise.all([request('/overview'),request('/leaves'),request('/timesheets')])
      .then(([summary,l,t])=>{if(live){setOverview(summary);setLeaves(l.requests??[]);setTimesheets(t.timesheets??[]);}})
      .catch(err=>{if(live)setError(err.message);})
      .finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[]);

  function go(pageName){setPage(pageName);setError('');setNotice(''); window.scrollTo?.({top:0,behavior:'smooth'});}
  async function review(type,id) {
    setDetailLoading(true);setError('');setNotice('');setComment('');setSelected(null);
    setPage(type==='leaves' ? 'Leave Decision' : 'Timesheet Review');
    try {setSelected(await request(`/${type}/${id}`));}
    catch(err){setError(err.message);}
    finally{setDetailLoading(false);}
  }
  async function decide(type,decision) {
    if (!selected || busy) return;
    if(decision==='rejected' && !comment.trim()) {setError('Please enter a rejection reason.');return;}
    const verb=decision==='approved'?'approve':'reject';
    if(!window.confirm(`Are you sure you want to ${verb} this ${type==='leaves'?'leave request':'timesheet'}?`))return;
    setBusy(true);setError('');
    try {
      await request(`/${type}/${selected.id}/decision`,{method:'POST',body:JSON.stringify({decision,comment})});
      await load();
      setSelected(null);setComment('');setNotice(`${type==='leaves'?'Leave request':'Timesheet'} ${decision}.`);
      setInboxType(type);setFilter('all');setPage('Approval Inbox');
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  const pending = [...leaves.filter(x=>x.status==='pending').map(x=>({type:'Leave', ...x})),
    ...timesheets.filter(x=>x.status==='submitted').map(x=>({type:'Timesheet', ...x}))];
  const records=inboxType==='leaves'?leaves:timesheets;
  const filtered=filter==='all'?records:records.filter(x=>(inboxType==='leaves'?x.status==='pending':x.status==='submitted'));

  return <div className="ed-app md-app">
    <aside className="ed-sidebar" aria-label="Manager navigation">
      <div className="ed-sidebar-brand"><img src="/surge-logo.webp" alt="Surge"/><span>Time &amp; Leave</span></div>
      <div className="ed-nav-heading">MANAGER</div>
      <nav className="ed-navigation" aria-label="Main navigation">
        {navigation.map(item=><button key={item} type="button" className={'ed-nav-item'+(page===item?' ed-nav-active':'')} onClick={()=>{
          if(item==='Leave Decision'){setInboxType('leaves');setFilter('open');go('Approval Inbox');}
          else if(item==='Timesheet Review'){setInboxType('timesheets');setFilter('open');go('Approval Inbox');}
          else go(item);
        }}>{item}</button>)}
      </nav>
      <div className="ed-sidebar-footer">Smart Time &amp; Leave Assistant</div>
    </aside>
    <div className="ed-main-area">
      <header className="ed-topbar">
        <div className="ed-topbar-brand">Smart Time &amp; Leave Assistant</div>
        <div className="ed-account-actions"><span className="ed-user-name">{user.name}<span className="ed-user-role"> · Manager</span></span>
        <button className="ed-logout" type="button" disabled={loggingOut} onClick={onLogout}>{loggingOut?'Logging out...':'Log Out'}</button></div>
      </header>
      <main className="ed-content">
        {logoutError && <p className="md-alert md-error" role="alert">{logoutError}</p>}
        {error && <p className="md-alert md-error" role="alert">{error}</p>}
        {notice && <p className="md-alert md-success" role="status">{notice}</p>}
        {loading ? <p>Loading manager approvals...</p> : page==='Dashboard' ? <>
          <div className="ed-heading"><h1>Manager Dashboard</h1><p>Review approvals and team availability at a glance</p></div>
          <div className="ed-metrics">
            {[
              {label:'Timesheets pending',value:overview?.pendingTimesheets ?? '—',caption:'Awaiting review'},
              {label:'Leave pending',value:overview?.pendingLeave ?? '—',caption:'Awaiting review'},
              {label:'Direct reports',value:overview?.teamMembers ?? '—',caption:'Assigned employees'},
              {label:'Away right now',value:overview?.awayNow ?? '—',caption:'Approved leave only'}
            ].map(m=><section key={m.label} className="ed-metric"><p className="ed-metric-label">{m.label}</p><strong className="ed-metric-value">{m.value}</strong><p className="ed-metric-description">{m.caption}</p></section>)}
          </div>
          <div className="md-two-cols">
            <section className="ed-card md-queue"><div className="ed-card-title-row"><h2>Approval queue</h2><button type="button" className="ed-text-link" onClick={()=>go('Approval Inbox')}>View all approvals →</button></div>
              <div className="ed-table-scroll"><table className="ed-table"><thead><tr><th>Type</th><th>Employee</th><th>Request</th><th>Action</th></tr></thead><tbody>
                {pending.length===0?<tr><td colSpan="4" className="ed-empty-table">No requests awaiting review.</td></tr>:pending.slice(0,6).map(row=><tr key={`${row.type}-${row.id}`}><td>{row.type}</td><td>{row.employee}</td><td>{row.type==='Leave'?`${row.leaveType} · ${row.days} day(s)`:`Week ${dateNice(row.weekStart)}`}</td><td><button className="ed-text-link" type="button" onClick={()=>review(row.type==='Leave'?'leaves':'timesheets',row.id)}>Review →</button></td></tr>)}
              </tbody></table></div><button className="ed-button ed-button-primary md-bottom" type="button" onClick={()=>go('Approval Inbox')}>Open approval inbox</button>
            </section>
            <section className="ed-card md-capacity"><h2>Team status</h2><p><strong>{overview?.teamMembers ?? 0}</strong> direct reports</p><p><strong>{overview?.awayNow ?? 0}</strong> employees currently away on approved leave</p><p className="md-muted">Live utilization and coverage alerts are not yet implemented. Manager checks team coverage manually in Sprint 1.</p><button className="ed-button ed-button-outline md-bottom" type="button" onClick={()=>go('Team Calendar')}>View team calendar</button></section>
          </div>
        </>:page==='Approval Inbox'?<>
          <div className="ed-heading"><h1>Unified Approval Inbox</h1><p>Separate timesheet and leave review queues</p></div>
          <div className="md-toolbar"><div className="md-tabs">
            <button className={inboxType==='leaves'?'md-tab-active':''} onClick={()=>setInboxType('leaves')} type="button">Leave requests</button>
            <button className={inboxType==='timesheets'?'md-tab-active':''} onClick={()=>setInboxType('timesheets')} type="button">Timesheets</button>
          </div><label>Status: <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="open">Awaiting decision</option><option value="all">All statuses</option></select></label></div>
          <section className="ed-card"><h2>Requests {filter==='open'?'awaiting decision':'and review history'}</h2>
            <div className="ed-table-scroll"><table className="ed-table"><thead><tr><th>Employee</th><th>Request</th><th>Date / Week</th><th>Status</th><th>Action</th></tr></thead><tbody>
              {filtered.length===0?<tr><td colSpan="5" className="ed-empty-table">No matching requests.</td></tr>:filtered.map(row=><tr key={row.id}><td>{row.employee}</td><td>{inboxType==='leaves'?`${row.leaveType} · ${row.days} day(s)`:`${hours(row.totalMinutes)} hours · ${row.entryCount} entries`}</td><td>{inboxType==='leaves'?`${dateNice(row.startDate)}${row.startDate!==row.endDate?' – '+dateNice(row.endDate):''}`:`Week ${dateNice(row.weekStart)}`}</td><td><span className={`md-status md-${row.status}`}>{statusName(row.status)}</span></td><td><button type="button" className="ed-text-link" onClick={()=>review(inboxType,row.id)}>Review →</button></td></tr>)}
            </tbody></table></div><p className="md-muted">Timesheet and leave decisions are separate approvals. Only your direct reports are listed.</p></section>
        </>:page==='Leave Decision' || page==='Timesheet Review' ? <>
          <div className="ed-heading"><h1>{page==='Leave Decision'?'Leave Approval Review':'Timesheet Review'}</h1><p>{page==='Leave Decision'?'Review leave details, balance and team coverage':'Review the employee’s logged hours and task notes'}</p></div>
          {detailLoading?<section className="ed-card">Loading request...</section>:!selected?<section className="ed-card"><p>Select a request from the Approval Inbox.</p><button className="ed-button ed-button-outline" type="button" onClick={()=>go('Approval Inbox')}>Back to inbox</button></section>:<div className="md-two-cols">
            <section className="ed-card md-detail"><h2>{page==='Leave Decision'?'Leave request details':'Weekly timesheet details'}</h2>
              <dl className="md-dl"><dt>Employee</dt><dd>{selected.employee}</dd>
                {page==='Leave Decision'?<><dt>Leave type</dt><dd>{selected.leaveType}</dd><dt>Requested dates</dt><dd>{dateNice(selected.startDate)}{selected.endDate!==selected.startDate?` – ${dateNice(selected.endDate)}`:''}</dd><dt>Duration</dt><dd>{selected.days} day(s)</dd><dt>Employee note</dt><dd>{selected.notes || 'No note provided'}</dd></>:<><dt>Week of</dt><dd>{dateNice(selected.weekStart)}</dd><dt>Total hours</dt><dd>{hours((selected.entries??[]).reduce((sum,e)=>sum+Number(e.minutes),0))}</dd></>}
                <dt>Status</dt><dd><span className={`md-status md-${selected.status}`}>{statusName(selected.status)}</span></dd>
                {selected.reviewComment && <><dt>Previous review note</dt><dd>{selected.reviewComment}</dd></>}
              </dl>
              {page==='Timesheet Review' && <div className="ed-table-scroll"><table className="ed-table"><thead><tr><th>Date</th><th>Project / task</th><th>Hours</th><th>Notes</th></tr></thead><tbody>{(selected.entries??[]).map((entry,i)=><tr key={i}><td>{dateNice(entry.workDate)}</td><td><strong>{entry.project}</strong><br/>{entry.task || '—'}</td><td>{hours(entry.minutes)}</td><td>{entry.notes || '—'}</td></tr>)}</tbody></table></div>}
            </section>
            <section className="ed-card md-review-panel"><h2>Manager decision</h2>
              {page==='Leave Decision'?<><p>✓ Dates and employee notes shown</p><p>✓ Server rechecks entitlement and approved-date overlap when approving</p><p className="md-warning">! Team coverage and client policy require your manual review.</p></>:<><p>✓ Submitted entries are locked for employees</p><p>✓ Logged projects, tasks and hours are shown</p><p className="md-warning">! Check work accuracy before approving.</p></>}
              <label className="md-comment">Decision note / rejection reason<textarea rows="4" maxLength="500" value={comment} onChange={e=>setComment(e.target.value)} placeholder="Required when rejecting a request"/></label>
              <div className="md-actions"><button type="button" className="ed-button ed-button-primary" disabled={busy || !['pending','submitted'].includes(selected.status)} onClick={()=>decide(page==='Leave Decision'?'leaves':'timesheets','approved')}>{busy?'Saving...':'Approve'}</button><button type="button" className="ed-button ed-button-outline" disabled={busy || !['pending','submitted'].includes(selected.status)} onClick={()=>decide(page==='Leave Decision'?'leaves':'timesheets','rejected')}>Reject</button></div>
              <button type="button" className="ed-text-link" onClick={()=>go('Approval Inbox')}>← Back to approval inbox</button>
              {selected.status!=='pending' && selected.status!=='submitted'&&<p className="md-muted">This request has already been reviewed and cannot be decided again.</p>}
            </section>
          </div>}
        </>:page==='Team Calendar' ? <TeamCalendar onOpenInbox={()=>{setInboxType('leaves');setFilter('open');go('Approval Inbox');}} />
        :<section className="ed-card md-placeholder"><h1>{page}</h1><p>This screen is planned for the next development tasks. No simulated or made-up team data is displayed.</p><button className="ed-button ed-button-primary" type="button" onClick={()=>go('Dashboard')}>Back to dashboard</button></section>}
      </main>
    </div>
  </div>;
}
