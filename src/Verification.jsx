import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Upload, FileCheck2, Check, AlertTriangle, MessageSquareWarning, ExternalLink, ClipboardList, Ban, CircleCheck, Clock, FlaskConical } from 'lucide-react';

// Phase 11: AI Partner Verification
// Application -> n8n -> Bright Data (listing) + OpenAI Vision (documents) -> rules engine -> human decision -> Sheets audit + HubSpot
const DOCS = [
  ['fssai', 'FSSAI licence', 'Mandatory'],
  ['registration', 'Business registration', 'Shop & establishment, Udyam, deed or incorporation'],
  ['gst', 'GST certificate', 'If GST applicable'],
  ['bank', 'Bank proof', 'Cancelled cheque or bank letter (mandatory)'],
  ['address', 'Address proof', 'Rent agreement, utility bill or property document']
];
const EMPTY = { restaurantName: '', legalName: '', ownerName: '', ownerEmail: '', ownerPhone: '', city: '', address: '', pincode: '', website: '', cuisine: '', gstApplicable: true };
const DEMOS = {
  ready: { label: 'Saffron Lane Kitchen (all documents)', app: { restaurantName: 'Saffron Lane Kitchen', legalName: 'Saffron Lane Foods Pvt Ltd', ownerName: 'Meera Kapoor', ownerEmail: 'meera@saffronlane.example', ownerPhone: '+91 98100 00001', city: 'Noida', address: 'Shop 14, Sector 18 Market, Noida, Uttar Pradesh 201301', pincode: '201301', website: '', cuisine: 'North Indian', gstApplicable: true }, docs: ['fssai', 'registration', 'gst', 'bank', 'address'] },
  blocked: { label: 'Tandoor Junction (expired licence, no bank proof)', app: { restaurantName: 'Tandoor Junction', legalName: 'Tandoor Junction', ownerName: 'Arjun Malhotra', ownerEmail: 'arjun@tandoorjunction.example', ownerPhone: '+91 98100 00002', city: 'Noida', address: 'Plot 7, Sector 63, Noida, Uttar Pradesh 201309', pincode: '201309', website: '', cuisine: 'Mughlai', gstApplicable: true }, docs: ['fssai', 'registration', 'gst', 'address'] },
  review: { label: 'Chai Corner Cafe (name and address gaps)', app: { restaurantName: 'Chai Corner Cafe', legalName: 'Chai Corner Cafe', ownerName: 'Ravi Sharma', ownerEmail: 'ravi@chaicorner.example', ownerPhone: '+91 98100 00003', city: 'Greater Noida', address: 'Kiosk 3, Pari Chowk, Greater Noida, Uttar Pradesh 201308', pincode: '201308', website: '', cuisine: 'Cafe', gstApplicable: false }, docs: ['fssai', 'registration', 'bank'] }
};
const readyTag = r => r === 'Ready' ? 'green' : r === 'Blocked' || r === 'Not ready' ? 'red' : r ? 'orange' : '';
const statusTag = s => s === 'Approved' ? 'green' : s === 'Escalated' || s === 'Corrections requested' ? 'red' : s === 'Verifying' ? 'orange' : '';
const checkIcon = s => s === 'pass' ? <CircleCheck size={16} className="ver-ok" /> : s === 'fail' ? <Ban size={16} className="ver-bad" /> : s === 'n/a' ? <Clock size={16} className="muted" /> : <AlertTriangle size={16} className="ver-warn" />;

async function call(body) {
  const r = await fetch('/api/verification', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.success === undefined) throw new Error(d.error || 'Verification service unavailable');
  return d;
}

// Shrink photos/scans in the browser (max 1600px, JPEG) so the upload stays small. Nothing is stored.
function compress(blob) {
  return new Promise((resolve, reject) => {
    const img = new Image(), src = URL.createObjectURL(blob);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(src);
      let q = 0.82, out = c.toDataURL('image/jpeg', q);
      while (out.length > 1_200_000 && q > 0.4) { q -= 0.12; out = c.toDataURL('image/jpeg', q); }
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(src); reject(new Error('Not a readable image')); };
    img.src = src;
  });
}

function Link({ href, children }) {
  return href ? <a className="link" href={href} target="_blank" rel="noreferrer">{children} <ExternalLink size={11} /></a> : null;
}

export default function Verification({ onNotice }) {
  const [apps, setApps] = useState([]);
  const [sel, setSel] = useState('');
  const [busy, setBusy] = useState('');       // 'list' | 'submit' | 'decide'
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [docs, setDocs] = useState({});       // key -> { name, data }
  const [note, setNote] = useState('');
  const [lastCrm, setLastCrm] = useState(null);
  const poll = useRef(null);

  async function load(quiet) {
    if (!quiet) setBusy('list');
    try {
      const d = await call({ action: 'list' });
      if (d.applications) setApps(d.applications);
      return d.applications || [];
    } catch (e) { if (!quiet) setError(e.message); return null; } finally { if (!quiet) setBusy(''); }
  }
  useEffect(() => { load().then(a => { if (a && a.length) setSel(a[0].id); }); return () => clearTimeout(poll.current); }, []);

  // While any application is still verifying, refresh every 8 seconds (max ~3 minutes).
  function watch(n = 0) {
    clearTimeout(poll.current);
    if (n > 22) return;
    poll.current = setTimeout(async () => {
      const a = await load(true);
      if (a && a.some(x => x.status === 'Verifying')) watch(n + 1);
    }, 8000);
  }
  useEffect(() => { if (apps.some(x => x.status === 'Verifying')) watch(); }, [apps.length]);

  async function pick(key, file) {
    if (!file) return;
    try { const data = await compress(file); setDocs(d => ({ ...d, [key]: { name: file.name || key, data } })); }
    catch (e) { setError(DOCS.find(x => x[0] === key)[1] + ': ' + e.message); }
  }

  async function loadDemo(k) {
    const demo = DEMOS[k];
    setError(''); setForm({ ...EMPTY, ...demo.app }); setDocs({}); setShowForm(true);
    for (const key of demo.docs) {
      try { const r = await fetch('/specimens/' + k + '/' + key + '.jpg'); await pick(key, await r.blob()); } catch (e) { /* skip */ }
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy('submit'); setError('');
    try {
      const d = await call({ action: 'submit', app: form, docs: Object.fromEntries(Object.entries(docs).map(([k, v]) => [k, v.data])) });
      if (!d.success) { setError(d.errors.join(' · ') || 'Submission failed'); return; }
      onNotice && onNotice(d.message || 'Application received. Verification is running.');
      setShowForm(false); setForm(EMPTY); setDocs({});
      const a = await load(true);
      setSel(d.applicationId);
      if (a && !a.some(x => x.id === d.applicationId)) setApps(x => [{ id: d.applicationId, restaurantName: form.restaurantName, city: form.city, status: 'Verifying', overrides: [], report: null, submittedAt: new Date().toISOString() }, ...x]);
      watch();
    } catch (err) { setError(err.message); } finally { setBusy(''); }
  }

  async function decide(decision) {
    const a = apps.find(x => x.id === sel);
    if (!a) return;
    if (decision !== 'approve' && !note.trim()) { setError('Add a note for the applicant or the escalation team first.'); return; }
    setBusy('decide'); setError('');
    try {
      const d = await call({ action: 'decide', applicationId: a.id, decision, note: note.trim() });
      if (d.applications) setApps(d.applications);
      if (!d.success) { setError(d.errors.join(' · ') || 'Decision not saved'); return; }
      setNote('');
      if (decision === 'approve') {
        setLastCrm(d.crm ? { name: a.restaurantName, ...d.crm } : null);
        onNotice && onNotice(a.restaurantName + ' approved' + (d.crm && d.crm.synced ? ' and added to HubSpot.' : ' and added to Restaurant Partners.'));
      } else onNotice && onNotice(d.message);
    } catch (err) { setError(err.message); } finally { setBusy(''); }
  }

  const a = apps.find(x => x.id === sel);
  const R = a && a.report;
  const pending = apps.filter(x => x.status === 'Pending review').length;
  const blocked = apps.filter(x => x.readiness === 'Blocked' && x.status !== 'Approved').length;
  const approved = apps.filter(x => x.status === 'Approved').length;
  const set = k => e => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return <>
    {error && <div className="toast err">{error}<button onClick={() => setError('')}>×</button></div>}
    {lastCrm && <div className="toast">{lastCrm.name} → HubSpot: {lastCrm.synced ? <>synced. <Link href={lastCrm.companyUrl}>Company</Link> · <Link href={lastCrm.dealUrl}>Onboarding deal</Link></> : (lastCrm.errors[0] || 'not synced yet')}<button onClick={() => setLastCrm(null)}>×</button></div>}

    <div className="metrics">
      <div className="metric"><div className="metric-top"><span>Applications</span><ClipboardList size={19} /></div><strong>{apps.length}</strong><small>In the verification log</small></div>
      <div className="metric"><div className="metric-top"><span>Awaiting decision</span><Clock size={19} /></div><strong>{pending}</strong><small>Report ready for review</small></div>
      <div className="metric"><div className="metric-top"><span>Blocked</span><Ban size={19} /></div><strong>{blocked}</strong><small>Missing or expired mandatory documents</small></div>
      <div className="metric"><div className="metric-top"><span>Approved</span><ShieldCheck size={19} /></div><strong>{approved}</strong><small>Sent to Restaurant Partners & HubSpot</small></div>
    </div>

    <section className="panel">
      <div className="panel-title">
        <h3><Upload size={20} /> New partner application</h3>
        <div className="actions">
          <select className="ver-demo" value="" onChange={e => e.target.value && loadDemo(e.target.value)} disabled={!!busy}>
            <option value="">Load a specimen application…</option>
            {Object.entries(DEMOS).map(([k, d]) => <option key={k} value={k}>{d.label}</option>)}
          </select>
          <button className="secondary" onClick={() => setShowForm(s => !s)}>{showForm ? 'Hide form' : 'Enter manually'}</button>
        </div>
      </div>
      {!showForm && <p className="muted">Submit an application with document photos. n8n checks the Google Maps listing with Bright Data, reads the documents with OpenAI Vision, and scores readiness against fixed rules. A person always makes the final decision. Specimen applications use clearly labelled dummy documents.</p>}
      {showForm && <form onSubmit={submit}>
        <div className="ver-grid">
          <label>Restaurant name*<input value={form.restaurantName} onChange={set('restaurantName')} maxLength={80} required /></label>
          <label>Legal entity name*<input value={form.legalName} onChange={set('legalName')} maxLength={120} required /></label>
          <label>Owner name*<input value={form.ownerName} onChange={set('ownerName')} maxLength={80} required /></label>
          <label>Owner email*<input type="email" value={form.ownerEmail} onChange={set('ownerEmail')} maxLength={120} required /></label>
          <label>Owner phone*<input value={form.ownerPhone} onChange={set('ownerPhone')} maxLength={20} required /></label>
          <label>City*<input value={form.city} onChange={set('city')} maxLength={40} required /></label>
          <label className="wide">Premises address*<input value={form.address} onChange={set('address')} maxLength={240} required /></label>
          <label>PIN code<input value={form.pincode} onChange={set('pincode')} maxLength={6} pattern="[1-9][0-9]{5}" /></label>
          <label>Cuisine<input value={form.cuisine} onChange={set('cuisine')} maxLength={60} /></label>
          <label>Website<input type="url" value={form.website} onChange={set('website')} maxLength={160} placeholder="https://" /></label>
          <label className="ver-check"><input type="checkbox" checked={form.gstApplicable} onChange={set('gstApplicable')} /> GST registration applicable</label>
        </div>
        <div className="ver-docs">{DOCS.map(([k, label, hint]) => <label key={k} className={'ver-doc' + (docs[k] ? ' has' : '')}>
          {docs[k] ? <img src={docs[k].data} alt="" /> : <FileCheck2 size={22} />}
          <span><b>{label}</b><small>{docs[k] ? docs[k].name : hint}</small></span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => pick(k, e.target.files[0])} />
          {docs[k] && <button type="button" className="link" onClick={e => { e.preventDefault(); setDocs(d => { const x = { ...d }; delete x[k]; return x; }); }}>Remove</button>}
        </label>)}</div>
        <p className="muted">Photos are compressed in your browser and sent only for this check. They are not stored; the log keeps the extracted details (bank account: last 4 digits only).</p>
        <button className="primary" disabled={!!busy}><ShieldCheck size={15} /> {busy === 'submit' ? 'Submitting…' : 'Submit for verification'}</button>
      </form>}
    </section>

    <div className="ver-layout">
      <section className="panel">
        <div className="panel-title"><h3><ClipboardList size={20} /> Application queue</h3><button className="link" onClick={() => load()} disabled={!!busy}>Refresh</button></div>
        {busy === 'list' && <p className="muted">Loading applications…</p>}
        {busy !== 'list' && !apps.length && <p className="muted">No applications yet. Load a specimen application above to try it.</p>}
        {apps.map(x => <button key={x.id} className={'application ' + (sel === x.id ? 'selected' : '')} onClick={() => setSel(x.id)}>
          <span><b>{x.restaurantName}</b><small>{x.id} · {x.city}</small></span>
          <span className="ver-qtags">{x.score != null && <b>{x.score}</b>}<span className={'tag ' + (x.status === 'Pending review' ? readyTag(x.readiness) : statusTag(x.status))}>{x.status === 'Pending review' ? x.readiness : x.status}</span></span>
        </button>)}
      </section>

      <section className="panel">
        {!a && <p className="muted">Select an application to see its verification report.</p>}
        {a && <>
          <div className="panel-title"><h3>{a.restaurantName}</h3><span className={'tag ' + statusTag(a.status)}>{a.status}</span></div>
          <p className="muted">{a.id} · {a.legalName} · {a.ownerName} ({a.ownerEmail}) · {a.address}</p>
          {a.status === 'Verifying' && <p className="ver-running"><Clock size={15} /> Verification is running: Google Maps listing check, document reading and scoring. This takes about a minute; the page refreshes on its own.</p>}
          {R && <>
            <div className="ver-score"><div className="score">{a.score}<small>/100 document readiness</small></div><span className={'tag ' + readyTag(a.readiness)}>{a.readiness}</span></div>
            {R.overrides.length > 0 && <div className="ver-override"><Ban size={16} /> <span><b>Blocked regardless of score:</b> {R.overrides.join('; ')}</span></div>}
            <div className="ver-checks">{R.checks.map(c => <div key={c.key} className="ver-checkrow">
              {checkIcon(c.status)}
              <div><b>{c.label}</b><small>{c.evidence}</small><small className="muted">{c.method}</small></div>
              <span className="ver-pts">{c.score}/{c.weight}</span>
            </div>)}</div>
            {R.listing && <p className="muted">Listing found: {R.listing.name}{R.listing.rating ? ' · ★ ' + R.listing.rating : ''} <Link href={R.listing.mapsUrl}>Google Maps</Link></p>}
            {R.issues.length > 0 && <><h4 className="ver-h4">AI document notes</h4><ul className="ver-issues">{R.issues.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
          </>}
          {a.decisionNote && <p className="muted"><b>Decision note:</b> {a.decisionNote}</p>}
          {a.restaurantId && <p className="muted">Partner ID {a.restaurantId} · added to Restaurant Partners (stage: Contract sent)</p>}
          {a.status === 'Pending review' && <>
            <label className="ver-note">Note for the applicant or escalation team<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={400} placeholder="Required for Request corrections and Escalate" /></label>
            <div className="actions">
              <button className="primary" disabled={!!busy || a.readiness === 'Blocked'} title={a.readiness === 'Blocked' ? 'Mandatory documents are missing or expired' : ''} onClick={() => decide('approve')}><Check size={14} /> {busy === 'decide' ? 'Saving…' : 'Approve partner'}</button>
              <button className="secondary" disabled={!!busy} onClick={() => decide('corrections')}><MessageSquareWarning size={14} /> Request corrections</button>
              <button className="secondary" disabled={!!busy} onClick={() => decide('escalate')}><AlertTriangle size={14} /> Escalate</button>
            </div>
          </>}
          <small className="muted ver-foot"><FlaskConical size={12} /> Weights are proposed document-readiness weights (FSSAI 30, registration 20, address 15, GST 10, banking 10, listing 10, completeness 5), not regulatory criteria. No official FoSCoS, GST or bank lookups are made in this demo. Every decision is logged to the audit sheet.</small>
        </>}
      </section>
    </div>
  </>;
}
