import React, { useEffect, useState } from 'react';
import { Search, Sparkles, UserSearch, Check, X, ExternalLink, MapPin, Star, Target, Users, Handshake } from 'lucide-react';

// Phase 10: AI Partner Acquisition Studio
// Bright Data (discover) -> OpenAI (qualify) -> Hunter.io (owner lookup) -> human approval -> HubSpot
const CATEGORIES = [['restaurant', 'Restaurant'], ['cloud kitchen', 'Cloud kitchen'], ['cafe', 'Cafe'], ['bakery', 'Bakery'], ['sweet shop', 'Sweet shop'], ['quick service restaurant', 'Quick service (QSR)'], ['dhaba', 'Dhaba']];
const tierTag = t => t === 'A' ? 'green' : t === 'B' ? 'orange' : t === 'C' ? 'red' : '';
const statusTag = s => s === 'Approved' ? 'green' : s === 'Rejected' ? 'red' : '';

async function call(body) {
  const r = await fetch('/api/prospects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !Array.isArray(d.prospects)) throw new Error(d.error || 'Acquisition service unavailable');
  return d;
}

function Link({ href, children }) {
  return href ? <a className="link" href={href} target="_blank" rel="noreferrer">{children} <ExternalLink size={11} /></a> : null;
}

export default function Acquisition({ onNotice }) {
  const [form, setForm] = useState({ city: 'Noida', cuisine: 'Biryani', category: 'restaurant' });
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState('');          // 'list' | 'discover' | prospect id
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('Open');
  const [lastCrm, setLastCrm] = useState(null);

  async function run(body, key) {
    setBusy(key); setError('');
    try {
      const d = await call(body);
      setList(d.prospects);
      if (d.errors.length) setError(d.errors.join(' · '));
      return d;
    } catch (e) { setError(e.message); return null; } finally { setBusy(''); }
  }

  useEffect(() => { run({ action: 'list' }, 'list'); }, []);

  async function discover(e) {
    e.preventDefault();
    if (!form.city.trim()) { setError('Enter a city.'); return; }
    const d = await run({ action: 'discover', ...form }, 'discover');
    if (d) { setFilter('Open'); onNotice && onNotice(d.message || (d.newCount ? d.newCount + ' new prospects found.' : 'No new prospects found.')); }
  }
  async function enrich(p) {
    const d = await run({ action: 'enrich', prospectId: p.id }, p.id);
    if (d) { const x = d.prospects.find(q => q.id === p.id); onNotice && onNotice(x ? p.name + ': ' + x.enrichment : 'Enrichment finished.'); }
  }
  async function decide(p, decision) {
    const d = await run({ action: 'decide', prospectId: p.id, decision }, p.id);
    if (!d) return;
    if (decision === 'approve') {
      setLastCrm(d.crm ? { name: p.name, ...d.crm } : null);
      onNotice && onNotice(d.crm && d.crm.synced ? p.name + ' approved and added to HubSpot as a new partner lead.' : p.name + ' approved and added to Restaurant Partners.' + (d.crm && d.crm.errors.length ? ' ' + d.crm.errors[0] : ''));
    } else onNotice && onNotice(p.name + ' rejected.');
  }

  const open = list.filter(p => p.status !== 'Approved' && p.status !== 'Rejected');
  const shown = filter === 'Open' ? open : filter === 'All' ? list : list.filter(p => p.status === filter);
  const a = open.filter(p => p.tier === 'A').length, enriched = list.filter(p => /owner found|business email/i.test(p.enrichment)).length, approved = list.filter(p => p.status === 'Approved').length;

  return <>
    <section className="panel">
      <div className="panel-title"><h3><Search size={20} /> Discover restaurants</h3><span className="tag orange">Bright Data · Google Maps</span></div>
      <form className="acq-form" onSubmit={discover}>
        <label>City<input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="e.g. Noida" maxLength={40} /></label>
        <label>Cuisine (optional)<input value={form.cuisine} onChange={e => setForm({ ...form, cuisine: e.target.value })} placeholder="e.g. Biryani" maxLength={40} /></label>
        <label>Business category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <button className="primary" disabled={!!busy}><Sparkles size={15} /> {busy === 'discover' ? 'Discovering & scoring…' : 'Discover & qualify 10'}</button>
      </form>
      {busy === 'discover' && <p className="muted">Searching Google Maps via Bright Data, then OpenAI scores each restaurant. This takes about 20–40 seconds.</p>}
      <p className="muted">Each search pulls up to 10 restaurants (each result uses Bright Data credits). Already-saved restaurants are skipped. Nothing is contacted automatically — every partner needs your approval.</p>
    </section>

    {error && <div className="toast err">{error}<button onClick={() => setError('')}>×</button></div>}
    {lastCrm && <div className="toast">{lastCrm.name} → HubSpot: {lastCrm.synced ? <>synced. <Link href={lastCrm.companyUrl}>Company</Link> · <Link href={lastCrm.dealUrl}>Acquisition deal</Link></> : (lastCrm.errors[0] || 'not synced yet')}<button onClick={() => setLastCrm(null)}>×</button></div>}

    <div className="metrics">
      <div className="metric"><div className="metric-top"><span>Open prospects</span><Target size={19} /></div><strong>{open.length}</strong><small>Awaiting review</small></div>
      <div className="metric"><div className="metric-top"><span>Tier A (contact first)</span><Star size={19} /></div><strong>{a}</strong><small>AI score 75+</small></div>
      <div className="metric"><div className="metric-top"><span>Owners identified</span><Users size={19} /></div><strong>{enriched}</strong><small>Via Hunter.io</small></div>
      <div className="metric"><div className="metric-top"><span>Approved partners</span><Handshake size={19} /></div><strong>{approved}</strong><small>Sent to HubSpot CRM</small></div>
    </div>

    <section className="panel">
      <div className="panel-title">
        <h3><Target size={20} /> Prospect pipeline</h3>
        <div className="seg">{['Open', 'Approved', 'Rejected', 'All'].map(f => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
      </div>
      {busy === 'list' && <p className="muted">Loading prospects…</p>}
      {busy !== 'list' && !shown.length && <p className="muted">{list.length ? 'No prospects in this view.' : 'No prospects yet. Run a discovery search above.'}</p>}
      <div className="acq-list">{shown.map(p => <div className={'acq-card' + (p.isNew ? ' new' : '')} key={p.id}>
        <div className="acq-score"><b>{p.score ?? '—'}</b>{p.tier && <span className={'tag ' + tierTag(p.tier)}>Tier {p.tier}</span>}</div>
        <div className="acq-main">
          <div className="acq-head"><b>{p.name}</b>{p.isNew && <span className="tag green">New</span>}{p.status !== 'New' && <span className={'tag ' + statusTag(p.status)}>{p.status}</span>}</div>
          <small className="muted">{[p.category, p.rating != null ? '★ ' + p.rating + (p.reviews != null ? ' (' + p.reviews.toLocaleString('en-IN') + ' reviews)' : '') : 'No rating', p.priceLevel].filter(Boolean).join(' · ')}</small>
          <small className="muted"><MapPin size={11} /> {p.address || p.city} {p.phone && '· ' + p.phone}</small>
          {p.reason && <p className="acq-reason">{p.reason}</p>}
          <small className="acq-owner">{p.ownerName ? <>Owner: <b>{p.ownerName}</b>{p.ownerTitle && ', ' + p.ownerTitle}{p.ownerEmail && ' · ' + p.ownerEmail} <Link href={p.ownerLinkedIn}>LinkedIn</Link></> : <span className="muted">{p.enrichment || 'Not enriched'}</span>}</small>
          <small><Link href={p.mapsUrl}>Google Maps</Link> {p.website && <Link href={p.website}>Website</Link>} {p.restaurantId && <span className="muted">· Partner ID {p.restaurantId}</span>}</small>
        </div>
        <div className="acq-actions">
          {p.status !== 'Approved' && p.status !== 'Rejected' && <>
            <button className="secondary" disabled={!!busy} onClick={() => enrich(p)}><UserSearch size={14} /> {busy === p.id ? 'Working…' : /owner found/i.test(p.enrichment) ? 'Re-check owner' : 'Find owner'}</button>
            <button className="primary" disabled={!!busy} onClick={() => decide(p, 'approve')}><Check size={14} /> Approve</button>
            <button className="secondary" disabled={!!busy} onClick={() => decide(p, 'reject')}><X size={14} /> Reject</button>
          </>}
          {p.status === 'Rejected' && <button className="secondary" disabled={!!busy} onClick={() => decide(p, 'approve')}><Check size={14} /> Approve instead</button>}
        </div>
      </div>)}</div>
      <small className="muted">Scores are AI estimates from public Google Maps data (rating, reviews, category). Verify before outreach. Owner details come from Hunter.io using the restaurant's website, and may be incomplete; restaurants without their own website can't be looked up.</small>
    </section>
  </>;
}
