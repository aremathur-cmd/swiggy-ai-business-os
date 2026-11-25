import React, { useState } from 'react';
import { RefreshCw, Store, Users, Handshake, Headphones, ExternalLink } from 'lucide-react';

// Phase 9: Partner CRM. One button runs the n8n workflow that syncs
// RESTAURANT_PARTNERS and COMPLAINTS into the demo HubSpot account.
const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const stageTag = s => s === 'Live on Swiggy' ? 'green' : s === 'Lost' ? 'red' : 'orange';
const time = d => { try { return new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return d; } };

function Open({ href, children }) {
  if (!href) return <span className="muted">—</span>;
  return <a className="link" href={href} target="_blank" rel="noreferrer">{children} <ExternalLink size={12} /></a>;
}

export default function Crm({ onNotice }) {
  const [st, setSt] = useState({ loading: false, data: null, error: null });

  async function sync() {
    setSt(x => ({ ...x, loading: true, error: null }));
    try {
      const r = await fetch('/api/crm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sync' }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !Array.isArray(d.partners)) throw new Error(d.error || 'CRM sync unavailable');
      setSt({ loading: false, data: d, error: null });
      const c = d.created, n = c.companies + c.deals + c.tickets;
      onNotice && onNotice(!d.success ? 'Sync finished with errors — see below.' : n ? `Synced to HubSpot: ${c.companies} companies, ${c.deals} deals, ${c.tickets} tickets created.` : 'HubSpot is already up to date — nothing new to sync.');
    } catch (e) {
      setSt({ loading: false, data: null, error: e.message || 'CRM sync unavailable' });
    }
  }

  const D = st.data;
  const P = D ? D.partners : [], T = D ? D.tickets : [];
  return <>
    <section className="panel">
      <div className="panel-title">
        <h3><Handshake size={20} /> HubSpot CRM sync</h3>
        <button className="primary small" onClick={sync} disabled={st.loading}><RefreshCw size={14} /> {st.loading ? 'Syncing…' : 'Sync to HubSpot'}</button>
      </div>
      {!D && !st.loading && !st.error && <p className="muted">Pushes restaurant partners from Google Sheets into HubSpot via n8n: <b>Companies</b> = restaurant profiles, <b>Contacts</b> = owners, <b>Deals</b> = onboarding pipeline, <b>Tickets</b> = complaints. Records already in HubSpot are skipped, so it is safe to click again.</p>}
      {st.loading && <p className="muted">Syncing with HubSpot… this takes about 10–15 seconds.</p>}
      {st.error && <p className="err-text">Sync unavailable: {st.error}</p>}
      {D && <>
        <div className="metrics">
          <div className="metric"><div className="metric-top"><span>Restaurants in CRM</span><Store size={19} /></div><strong>{P.filter(p => p.synced).length}/{P.length}</strong><small>{D.created.companies} new this sync</small></div>
          <div className="metric"><div className="metric-top"><span>Owner contacts</span><Users size={19} /></div><strong>{P.filter(p => p.synced).length}</strong><small>{D.created.contacts} created/updated</small></div>
          <div className="metric"><div className="metric-top"><span>Onboarding pipeline</span><Handshake size={19} /></div><strong>{inr(P.filter(p => p.synced).reduce((a, p) => a + p.gmv, 0))}</strong><small>Expected monthly GMV · {D.created.deals} new deals</small></div>
          <div className="metric"><div className="metric-top"><span>Support tickets</span><Headphones size={19} /></div><strong>{T.filter(t => t.synced).length}/{T.length}</strong><small>{D.created.tickets} new this sync</small></div>
        </div>
        {D.errors.length > 0 && <p className="err-text">{D.errors.join(' · ')}</p>}
        <small className="muted">Last sync {time(D.syncedAt)} · demo HubSpot account · sample data</small>
      </>}
    </section>

    {D && <div className="two" style={{ marginTop: 20 }}>
      <section className="panel">
        <div className="panel-title"><h3>Partner onboarding (Deals)</h3><span className="tag">{P.length} restaurants</span></div>
        <div className="tablewrap"><table>
          <thead><tr><th>Restaurant</th><th>Owner</th><th>Stage</th><th>Exp. GMV / mo</th><th>HubSpot</th></tr></thead>
          <tbody>{P.map(p => <tr key={p.restaurantId}>
            <td><b>{p.name}</b><br /><small className="muted">{p.restaurantId} · {p.city}</small></td>
            <td>{p.owner}</td>
            <td><span className={'tag ' + stageTag(p.stage)}>{p.stage}</span></td>
            <td>{inr(p.gmv)}</td>
            <td>{p.synced ? <><Open href={p.companyUrl}>Company</Open><br /><Open href={p.dealUrl}>Deal</Open>{p.newThisRun && <><br /><span className="tag green">New</span></>}</> : <span className="tag">Not synced</span>}</td>
          </tr>)}</tbody>
        </table></div>
      </section>
      <section className="panel">
        <div className="panel-title"><h3>Restaurant complaints (Tickets)</h3><span className="tag">{T.length} tickets</span></div>
        <div className="tablewrap"><table>
          <thead><tr><th>Ticket</th><th>Issue</th><th>Status</th><th>HubSpot</th></tr></thead>
          <tbody>{T.map(t => <tr key={t.ticketId}>
            <td><b>{t.ticketId}</b><br /><small className="muted">{t.orderId} · {t.restaurantId}</small></td>
            <td>{t.issue}</td>
            <td><span className={'tag ' + (/resolved|closed/i.test(t.status) ? 'green' : 'orange')}>{t.status}</span></td>
            <td>{t.synced ? <><Open href={t.url}>Ticket</Open>{t.newThisRun && <><br /><span className="tag green">New</span></>}</> : <span className="tag">Not synced</span>}</td>
          </tr>)}</tbody>
        </table></div>
      </section>
    </div>}
  </>;
}
