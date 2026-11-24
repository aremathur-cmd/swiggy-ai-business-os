import React, { useState } from 'react';
import { Megaphone, Copy, Download, AlertTriangle, Sparkles, Calculator } from 'lucide-react';

const OBJECTIVES = ['Increase orders', 'Promote a new menu item', 'Improve repeat orders', 'Boost weekday lunch orders', 'Increase average order value'];
const CHANNELS = ['Instagram', 'Facebook', 'WhatsApp', 'Swiggy in-app'];
const LANGUAGES = ['English', 'Hindi', 'Hinglish'];

const inr = n => (n == null || !Number.isFinite(n)) ? '—' : '₹' + Math.round(n).toLocaleString('en-IN');
const dlabel = d => { try { return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); } catch (e) { return d; } };

function copy(text, onNotice, what) {
  if (!navigator.clipboard) { onNotice('Clipboard unavailable in this browser.'); return; }
  navigator.clipboard.writeText(text).then(() => onNotice(what + ' copied to clipboard.')).catch(() => onNotice('Clipboard unavailable in this browser.'));
}

function Row({ k, v }) { return <tr><th>{k}</th><td>{v || '—'}</td></tr>; }

function RoiSimulator({ facts, brief, budget }) {
  const pct = facts && facts.offerPercent != null ? facts.offerPercent : (parseFloat(brief.offer) || 0);
  const [daily, setDaily] = useState(budget);
  const [days, setDays] = useState(brief.durationDays);
  const [cpo, setCpo] = useState(50);
  const [aov, setAov] = useState(Math.round((facts && facts.latestAverageOrderValue) || 386));
  const [disc, setDisc] = useState(pct);
  const n = v => Math.max(0, Number(v) || 0);
  const spend = n(daily) * n(days);
  const orders = n(cpo) > 0 ? Math.floor(spend / n(cpo)) : 0;
  const sales = orders * n(aov) * (1 - Math.min(100, n(disc)) / 100);
  const roas = spend > 0 ? sales / spend : 0;
  const field = (label, val, set, suffix) => <label>{label}<div className="roi-input"><input type="number" min="0" value={val} onChange={e => set(e.target.value)} />{suffix && <span>{suffix}</span>}</div></label>;
  return <div className="roi">
    <div className="roi-grid">
      {field('Daily ad budget (₹)', daily, setDaily)}
      {field('Duration', days, setDays, 'days')}
      {field('Assumed cost per incremental order (₹)', cpo, setCpo)}
      {field('Average order value (₹)', aov, setAov)}
      {field('Discount', disc, setDisc, '%')}
    </div>
    <div className="roi-out">
      <div><span>Total ad spend</span><b>{inr(spend)}</b></div>
      <div><span>Est. incremental orders</span><b>{orders.toLocaleString('en-IN')}</b></div>
      <div><span>Est. sales after discount</span><b>{inr(sales)}</b></div>
      <div><span>Est. ROAS</span><b>{roas.toFixed(2)}x</b></div>
    </div>
    <p className="muted">Illustrative projection, not a forecast. Average order value defaults to {facts && facts.latestDate ? dlabel(facts.latestDate) : 'latest'} demo data. Food cost, packaging, platform commission and taxes are excluded; the discount is assumed to apply to the whole order.</p>
  </div>;
}

export default function Marketing({ onNotice }) {
  const [form, setForm] = useState({ restaurant: 'Sample Biryani Kitchen', objective: 'Increase orders', channel: 'Instagram', menuItem: 'Chicken Biryani', audience: 'Local food lovers', offer: '20% off', language: 'English', durationDays: 7, dailyBudget: 500 });
  const [state, setState] = useState({ loading: false, data: null, error: null, budget: 500 });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function generate() {
    if (state.loading) return;
    setState(s => ({ ...s, loading: true, error: null }));
    try {
      const r = await fetch('/api/marketing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.error || 'Campaign generation failed');
      setState({ loading: false, data: d, error: null, budget: Math.max(0, Number(form.dailyBudget) || 0) });
      onNotice('Campaign draft generated. Nothing was published.');
    } catch (e) {
      setState(s => ({ ...s, loading: false, error: e.message || 'Campaign generation failed' }));
    }
  }

  const d = state.data, c = d && d.campaign, b = d && d.brief, f = d && d.facts;
  const unavailable = f && f.menuItemFound && f.menuItemAvailability && f.menuItemAvailability.toLowerCase() !== 'available';
  const captionText = c ? c.caption + '\n\n' + c.hashtags.join(' ') : '';

  return <div className="mkt">
    <section className="panel no-print">
      <div className="panel-title"><h3><Megaphone size={20} /> Campaign brief</h3><span className="tag orange">Phase 6 · OpenAI via n8n</span></div>
      <div className="mkt-form">
        <label>Restaurant<input value={form.restaurant} onChange={set('restaurant')} maxLength={80} /></label>
        <label>Objective<select value={form.objective} onChange={set('objective')}>{OBJECTIVES.map(o => <option key={o}>{o}</option>)}</select></label>
        <label>Channel<select value={form.channel} onChange={set('channel')}>{CHANNELS.map(o => <option key={o}>{o}</option>)}</select></label>
        <label>Menu item<input value={form.menuItem} onChange={set('menuItem')} maxLength={60} /></label>
        <label>Audience<input value={form.audience} onChange={set('audience')} maxLength={80} /></label>
        <label>Offer<input value={form.offer} onChange={set('offer')} maxLength={60} placeholder="e.g. 20% off" /></label>
        <label>Language<select value={form.language} onChange={set('language')}>{LANGUAGES.map(o => <option key={o}>{o}</option>)}</select></label>
        <label>Duration (days)<input type="number" min="3" max="14" value={form.durationDays} onChange={set('durationDays')} /></label>
        <label>Daily ad budget (₹)<input type="number" min="0" value={form.dailyBudget} onChange={set('dailyBudget')} /></label>
      </div>
      <button className="primary" onClick={generate} disabled={state.loading || !form.menuItem.trim() || !form.offer.trim() || !form.audience.trim()}>
        <Sparkles size={16} /> {state.loading ? 'Generating campaign… (about 15 s)' : d ? 'Regenerate campaign' : 'Generate campaign'}
      </button>
      {state.error && <p className="err-text">Campaign unavailable: {state.error}</p>}
      {!d && !state.loading && !state.error && <p className="muted">The AI writes the headline, caption, CTA, image prompt, strategy and content calendar, using your menu price and sales data from Google Sheets. Drafts only — nothing is published.</p>}
    </section>

    {c && <div className="print-area">
      <div className="mkt-head">
        <div><span className="tag orange">Campaign draft</span> <span className="tag">{b.channel} · {b.objective}</span></div>
        <div className="no-print mkt-actions">
          <button className="secondary" onClick={() => copy(JSON.stringify(d, null, 2), onNotice, 'Campaign JSON')}><Copy size={14} /> Copy JSON</button>
          <button className="primary small" onClick={() => window.print()}><Download size={14} /> Download PDF</button>
        </div>
      </div>
      <h2 className="mkt-title">{c.campaignName}</h2>
      {unavailable && <div className="warn"><AlertTriangle size={16} /> {f.menuItemName} is marked <b>{f.menuItemAvailability}</b> in your menu sheet. Make it available before running this campaign.</div>}
      {f && !f.menuItemFound && <div className="warn"><AlertTriangle size={16} /> “{b.menuItem}” was not found in your menu sheet, so no price was used.</div>}

      <section className="panel mkt-sec"><h3>1. Campaign overview</h3>
        <table className="kv"><tbody>
          <Row k="Restaurant" v={b.restaurant} /><Row k="Objective" v={b.objective} /><Row k="Menu item" v={b.menuItem} />
          <Row k="Regular price" v={f && f.regularPriceText} /><Row k="Price after offer" v={f && f.priceAfterOfferText} />
          <Row k="Target audience" v={b.audience} /><Row k="Channel" v={b.channel} /><Row k="Offer" v={b.offer} />
          <Row k="Duration" v={b.durationDays + ' days'} /><Row k="Language" v={b.language} /><Row k="Theme" v={c.theme} />
        </tbody></table>
      </section>

      <section className="panel mkt-sec"><h3>2. Creative concept</h3>
        <div className="creative"><span>PRIMARY HEADLINE</span><h2>{c.headline}</h2><p>{c.subheadline}</p></div>
        <p><b>Tagline:</b> {c.tagline}</p>
      </section>

      <section className="panel mkt-sec"><div className="panel-title"><h3>3. {b.channel} caption</h3><button className="secondary no-print" onClick={() => copy(captionText, onNotice, 'Caption')}><Copy size={14} /> Copy</button></div>
        <p className="caption">{c.caption}</p>
        <p className="hashtags">{c.hashtags.join(' ')}</p>
      </section>

      <section className="panel mkt-sec"><h3>4. Call to action</h3>
        <div className="cta">{c.cta}</div>
        <p className="muted">Alternative: {c.alternativeCta}</p>
      </section>

      <section className="panel mkt-sec"><div className="panel-title"><h3>5. AI image generation prompt</h3><button className="secondary no-print" onClick={() => copy(c.imagePrompt, onNotice, 'Image prompt')}><Copy size={14} /> Copy</button></div>
        <p className="prompt">{c.imagePrompt}</p>
      </section>

      <section className="panel mkt-sec"><h3>6. Campaign strategy</h3>
        <table className="kv"><tbody>
          <Row k="Target age" v={c.strategy.targetAge} /><Row k="Geographic targeting" v={c.strategy.geoTargeting} />
          <Row k="Audience interests" v={c.strategy.interests} /><Row k="Best times to post" v={c.strategy.bestTimes.join(', ')} />
          <Row k="Ad formats" v={c.strategy.adFormats.join(', ')} /><Row k="Daily budget (your input)" v={inr(state.budget)} />
          <Row k="Total budget" v={inr(state.budget * b.durationDays)} /><Row k="Primary KPI" v={c.strategy.primaryKpi} /><Row k="Secondary KPI" v={c.strategy.secondaryKpi} />
        </tbody></table>
        <h4>{b.durationDays}-day content calendar</h4>
        <div className="calendar">{c.calendar.map(x => <div key={x.day}><span>Day {x.day}</span><b>{x.title}</b><p>{x.idea}</p></div>)}</div>
      </section>

      <section className="panel mkt-sec"><h3><Calculator size={18} /> 7. Campaign ROI simulator</h3>
        <RoiSimulator key={d.generatedAt} facts={f} brief={b} budget={state.budget} />
      </section>

      <section className="panel mkt-sec"><h3>8. What the data says</h3>
        <p>{c.dataNotes}</p>
        {f && <p className="muted">Demo data {dlabel(f.periodFrom)} – {dlabel(f.periodTo)}: average order value {inr(f.latestAverageOrderValue)} on {dlabel(f.latestDate)}{f.salesDeclineDays && f.salesDeclineDays.length ? '; gross sales fell on ' + f.salesDeclineDays.map(dlabel).join(', ') : ''}.</p>}
        <p className="status-line"><b>Status:</b> Draft — pending restaurant approval, offer validation and creative production. Generated {new Date(d.generatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.</p>
      </section>
    </div>}
  </div>;
}
