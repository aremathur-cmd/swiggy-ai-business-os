 import React, { useState } from 'react';
import { Megaphone, Copy, Download, AlertTriangle, Sparkles, Calculator, ImageIcon, Lightbulb, Library, CheckCircle2, XCircle, RefreshCw, MessageCircle, Film, Tag } from 'lucide-react';

const OBJECTIVES = ['Increase orders', 'Promote a menu item', 'Win back customers', 'Boost weekday sales', 'Festival campaign', 'Increase average order value'];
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

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/), lines = [];
  let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines;
}

function compose(img, c, b, f, tall) {
  const W = 1080, H = tall ? 1920 : 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const s = Math.max(W / img.width, H / img.height);
  x.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  let g = x.createLinearGradient(0, 0, 0, H * 0.5); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H * 0.5);
  g = x.createLinearGradient(0, H * 0.72, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)');
  x.fillStyle = g; x.fillRect(0, H * 0.72, W, H * 0.28);
  const font = (w, px) => `${w} ${px}px Inter, "Segoe UI", Arial, sans-serif`;
  x.textBaseline = 'top'; x.fillStyle = '#fff';
  x.font = font(700, 30); x.fillText(String(b.restaurant).toUpperCase(), 70, 70);
  let size = 92, lines;
  do { x.font = font(900, size); lines = wrap(x, c.headline.toUpperCase(), W - 140 - 230); size -= 4; } while (lines.length > 3 && size > 52);
  size += 4; let y = 130;
  for (const l of lines.slice(0, 4)) { x.fillText(l, 70, y); y += size * 1.08; }
  if (c.tagline) { x.font = font(500, 34); x.fillStyle = '#ffe2cf'; for (const l of wrap(x, c.tagline, W - 140).slice(0, 2)) { y += 6; x.fillText(l, 70, y); y += 40; } }
  // offer badge
  const offer = String(b.offer).toUpperCase(), cx = W - 170, cy = 210, r = 120;
  x.fillStyle = '#f36522'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let os = 56, ol; do { x.font = font(900, os); ol = wrap(x, offer, r * 1.6); os -= 4; } while ((ol.length > 2 || ol.some(l => x.measureText(l).width > r * 1.7)) && os > 26);
  ol.slice(0, 2).forEach((l, i, a) => x.fillText(l, cx, cy + (i - (a.length - 1) / 2) * (os + 8)));
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  // price + CTA
  const by = H - 90;
  if (f && f.priceAfterOfferText) {
    x.font = font(900, 64); x.fillStyle = '#fff'; x.fillText(f.priceAfterOfferText.replace('Rs ', '₹'), 70, by - 110);
    const pw = x.measureText(f.priceAfterOfferText.replace('Rs ', '₹')).width;
    x.font = font(600, 34); x.fillStyle = '#ffd1b5'; const rt = (f.regularPriceText || '').replace('Rs ', '₹');
    x.fillText(rt, 70 + pw + 24, by - 112);
    const rw = x.measureText(rt).width; x.strokeStyle = '#ffd1b5'; x.lineWidth = 3; x.beginPath(); x.moveTo(70 + pw + 24, by - 124); x.lineTo(70 + pw + 24 + rw, by - 124); x.stroke();
  }
  x.font = font(900, 38); const cta = c.cta.toUpperCase(); const cw = Math.min(W - 140, x.measureText(cta).width + 80);
  x.fillStyle = '#fff'; const rr = 40; x.beginPath(); x.roundRect ? x.roundRect(70, by - 50, cw, 80, rr) : x.rect(70, by - 50, cw, 80); x.fill();
  x.fillStyle = '#111827'; x.textBaseline = 'middle'; x.fillText(cta, 110, by - 10, cw - 80);
  return cv.toDataURL('image/jpeg', 0.9);
}

function AdComposer({ c, b, f, onNotice }) {
  const [style, setStyle] = useState('vibrant');
  const [st, setSt] = useState({ loading: false, ad: null, error: null });
  const tall = b.channel === 'WhatsApp';
  async function gen() {
    if (st.loading) return;
    setSt({ loading: true, ad: st.ad, error: null });
    try {
      // Start the Kling task, then check every 4 s (up to ~3 min) until the image is ready.
      const call = async extra => {
        const r = await fetch('/api/ad-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ menuItem: b.menuItem, channel: b.channel, style, ...extra }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.success) throw new Error(d.error || 'Image generation failed');
        return d;
      };
      let d = await call({});
      for (let i = 0; d.status === 'processing' && i < 45; i++) {
        await new Promise(ok => setTimeout(ok, 4000));
        d = await call({ taskId: d.taskId });
      }
      if (d.status === 'processing') throw new Error('Kling is still working on the image. Please try again in a minute.');
      if (!d.imageUrl) throw new Error('Kling returned no image');
      const img = new Image();
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('Could not load image')); img.crossOrigin = 'anonymous'; img.src = d.imageUrl; });
      setSt({ loading: false, ad: compose(img, c, b, f, tall), error: null });
      onNotice('Ad image generated with Kling. Nothing was published.');
    } catch (e) { setSt(s => ({ ...s, loading: false, error: e.message || 'Image generation failed' })); }
  }
  function download() {
    const a = document.createElement('a'); a.href = st.ad; a.download = (c.campaignName || 'campaign').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '-ad.jpg'; a.click();
  }
  return <div className="adc">
    <div className="adc-bar no-print">
      <label>Photo style<select value={style} onChange={e => setStyle(e.target.value)}><option value="vibrant">Vibrant orange</option><option value="premium">Premium dark</option><option value="homestyle">Homestyle table</option></select></label>
      <button className="primary small" onClick={gen} disabled={st.loading}><ImageIcon size={14} /> {st.loading ? 'Creating image with Kling… (about 1–2 min)' : st.ad ? 'Regenerate image' : 'Generate ad image (Kling)'}</button>
      {st.ad && <button className="secondary" onClick={download}><Download size={14} /> Download JPG</button>}
    </div>
    {st.error && <p className="err-text no-print">Image unavailable: {st.error}</p>}
    {!st.ad && !st.loading && !st.error && <p className="muted no-print">Kling AI creates the food photo; the headline, offer, price and button are added on top as real text, so they are always spelled and priced correctly. {tall ? '1080×1920 (WhatsApp status).' : '1080×1350 (Instagram/Facebook feed).'}</p>}
    {st.ad && <img className={'adc-img' + (tall ? ' tall' : '')} src={st.ad} alt={'Ad creative for ' + b.menuItem} />}
  </div>;
}

async function callMarketing(body) {
  const r = await fetch('/api/marketing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.success) throw new Error(d.error || 'Marketing service unavailable');
  return d;
}

const statusTag = s => <span className={'tag ' + (s === 'Approved' ? 'green' : s === 'Rejected' ? 'red' : 'orange')}>{s || 'Draft'}</span>;

function Intelligence({ onUse }) {
  const [st, setSt] = useState({ loading: false, data: null, error: null });
  async function load() {
    setSt({ loading: true, data: null, error: null });
    try { setSt({ loading: false, data: await callMarketing({ action: 'recommend' }), error: null }); }
    catch (e) { setSt({ loading: false, data: null, error: e.message }); }
  }
  return <section className="panel no-print">
    <div className="panel-title"><h3><Lightbulb size={20} /> Marketing Intelligence</h3>
      <button className="primary small" onClick={load} disabled={st.loading}><Sparkles size={14} /> {st.loading ? 'Analysing sales & menu…' : st.data ? 'Refresh ideas' : 'Suggest campaigns from my data'}</button></div>
    {!st.data && !st.loading && !st.error && <p className="muted">AI reads your SALES and MENU sheets and suggests 3 campaigns, each tied to a figure from your data. Pick one to fill the brief below.</p>}
    {st.error && <p className="err-text">Suggestions unavailable: {st.error}</p>}
    {st.data && <div className="recs">{st.data.recommendations.map((r, i) => <div className="rec" key={i}>
      <span className="tag">{r.channel} · {r.objective}</span>
      <b>{r.title}</b>
      <p>{r.why}</p>
      <p className="muted">{r.menuItem} · {r.offer} · {r.audience}</p>
      <button className="secondary" onClick={() => onUse(r)}>Use this brief</button>
    </div>)}</div>}
  </section>;
}

function CampaignLibrary({ onNotice }) {
  const [st, setSt] = useState({ loading: false, items: null, error: null });
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(null);
  async function load() {
    setSt(s => ({ ...s, loading: true, error: null }));
    try { const d = await callMarketing({ action: 'list' }); setSt({ loading: false, items: d.campaigns, error: null }); }
    catch (e) { setSt(s => ({ ...s, loading: false, error: e.message })); }
  }
  React.useEffect(() => { load(); }, []);
  async function decide(id, decision) {
    setBusy(id);
    try {
      const d = await callMarketing({ action: 'approve', campaignId: id, decision });
      setSt(s => ({ ...s, items: s.items.map(x => x.campaignId === id ? { ...x, status: d.status, approvedAt: d.approvedAt } : x) }));
      onNotice('Campaign ' + id + ' marked ' + d.status + '. Nothing was published.');
    } catch (e) { onNotice('Could not update status: ' + e.message); }
    setBusy(null);
  }
  return <section className="panel">
    <div className="panel-title"><h3><Library size={20} /> Campaign library</h3>
      <button className="secondary" onClick={load} disabled={st.loading}><RefreshCw size={14} /> {st.loading ? 'Loading…' : 'Refresh'}</button></div>
    <p className="muted">Every generated campaign is saved to the MARKETING_CAMPAIGNS and CONTENT_CALENDAR tabs of your Google Sheet. Approving only changes the status; nothing is posted or paid for.</p>
    {st.error && <p className="err-text">Library unavailable: {st.error}</p>}
    {st.items && !st.items.length && <p className="muted">No campaigns yet. Generate one in the Create tab.</p>}
    {st.items && st.items.length > 0 && <div className="tablewrap"><table className="lib"><thead><tr><th>Campaign</th><th>Item · Offer</th><th>Channel</th><th>Created</th><th>Status</th><th></th></tr></thead><tbody>
      {st.items.map(x => <React.Fragment key={x.campaignId}>
        <tr>
          <td><b>{x.campaignName || x.headline}</b><br /><small className="muted">{x.campaignId} · {x.objective}</small></td>
          <td>{x.menuItem}<br /><small className="muted">{x.offer}</small></td>
          <td>{x.channel}</td>
          <td><small>{x.createdAt ? new Date(x.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}</small></td>
          <td>{statusTag(x.status)}</td>
          <td className="lib-actions">
            <button className="secondary" onClick={() => setOpen(open === x.campaignId ? null : x.campaignId)}>{open === x.campaignId ? 'Hide' : 'View'}</button>
            {x.status !== 'Approved' && <button className="secondary ok" disabled={busy === x.campaignId} onClick={() => decide(x.campaignId, 'approve')}><CheckCircle2 size={14} /> Approve</button>}
            {x.status !== 'Rejected' && <button className="secondary no" disabled={busy === x.campaignId} onClick={() => decide(x.campaignId, 'reject')}><XCircle size={14} /> Reject</button>}
          </td>
        </tr>
        {open === x.campaignId && <tr className="lib-detail"><td colSpan={6}>
          <h4>{x.headline}</h4><p><i>{x.tagline}</i></p>
          <div className="lib-grid">
            <div><h5>Caption</h5><p className="caption">{x.caption}</p><p className="hashtags">{x.hashtags}</p><p><b>CTA:</b> {x.cta}</p></div>
            <div><h5>WhatsApp message</h5><p className="caption">{x.whatsappMessage}</p><h5>Facebook post</h5><p className="caption">{x.facebookPost}</p></div>
            <div><h5>Reel script</h5><p className="caption">{x.reelScript}</p><h5>Offer ideas</h5><p className="caption">{x.offerIdeas}</p></div>
          </div>
          {x.calendar.length > 0 && <><h5>Content calendar</h5><div className="calendar">{x.calendar.map(c => <div key={c.day}><span>Day {c.day}</span><b>{c.title}</b><p>{c.idea}</p></div>)}</div></>}
          <p className="muted">{x.dataNotes}</p>
        </td></tr>}
      </React.Fragment>)}
    </tbody></table></div>}
  </section>;
}

export default function Marketing({ onNotice }) {
  const [form, setForm] = useState({ restaurant: 'Sample Biryani Kitchen', objective: 'Increase orders', channel: 'Instagram', menuItem: 'Chicken Biryani', audience: 'Local food lovers', offer: '20% off', language: 'English', durationDays: 7, dailyBudget: 500 });
  const [view, setView] = useState('Create');
  const [state, setState] = useState({ loading: false, data: null, error: null, budget: 500 });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function generate() {
    if (state.loading) return;
    setState(s => ({ ...s, loading: true, error: null }));
    try {
      const r = await fetch('/api/marketing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, action: 'generate' }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.error || 'Campaign generation failed');
      setState({ loading: false, data: d, error: null, budget: Math.max(0, Number(form.dailyBudget) || 0), status: d.status || 'Draft' });
      onNotice('Campaign draft generated and saved to your Campaign library (' + d.campaignId + '). Nothing was published.');
    } catch (e) {
      setState(s => ({ ...s, loading: false, error: e.message || 'Campaign generation failed' }));
    }
  }

  async function decideCurrent(decision) {
    try { const r = await callMarketing({ action: 'approve', campaignId: state.data.campaignId, decision }); setState(s => ({ ...s, status: r.status })); onNotice('Campaign marked ' + r.status + '. Nothing was published.'); }
    catch (e) { onNotice('Could not update status: ' + e.message); }
  }
  function useRec(r) {
    setForm(f => ({ ...f, objective: r.objective, channel: r.channel, menuItem: r.menuItem, audience: r.audience, offer: r.offer, language: r.language || f.language }));
    onNotice('Brief filled from recommendation: ' + r.title + '. Review it, then click Generate campaign.');
  }
  const d = state.data, c = d && d.campaign, b = d && d.brief, f = d && d.facts;
  const unavailable = f && f.menuItemFound && f.menuItemAvailability && f.menuItemAvailability.toLowerCase() !== 'available';
  const captionText = c ? c.caption + '\n\n' + c.hashtags.join(' ') : '';

  return <div className="mkt">
    <div className="mkt-hero no-print">
      <div><h2>AI Marketing Studio</h2><p>Create. Promote. Grow. — data-driven campaigns from your sales and menu.</p></div>
      <div className="seg">{['Create', 'Campaign library'].map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v === 'Create' ? <Sparkles size={14} /> : <Library size={14} />} {v}</button>)}</div>
    </div>
    {view === 'Campaign library' ? <CampaignLibrary onNotice={onNotice} /> : <>
    <Intelligence onUse={useRec} />
    <section className="panel no-print">
      <div className="panel-title"><h3><Megaphone size={20} /> Campaign brief</h3><span className="tag orange">Phase 7 · OpenAI via n8n</span></div>
      <div className="mkt-form">
        <label>Restaurant<input value={form.restaurant} onChange={set('restaurant')} maxLength={80} /></label>
        <label>Objective<select value={form.objective} onChange={set('objective')}>{OBJECTIVES.map(o => <option key={o}>{o}</option>)}</select></label>
        {form.objective === 'Festival campaign' && <label>Festival / occasion<input value={form.festival || ''} onChange={set('festival')} maxLength={40} placeholder="e.g. Diwali, Eid, IPL final" /></label>}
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
        <div>{statusTag(state.status)} <span className="tag">{b.channel} · {b.objective}{b.festival ? ' · ' + b.festival : ''}</span> {d.campaignId && <span className="tag">{d.campaignId}</span>}</div>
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

      <section className="panel mkt-sec"><div className="panel-title"><h3>5. Ad image</h3><button className="secondary no-print" onClick={() => copy(c.imagePrompt, onNotice, 'Image prompt')}><Copy size={14} /> Copy</button></div>
        <p className="prompt">{c.imagePrompt}</p>
        <h4>Finished ad creative</h4>
        <AdComposer key={d.generatedAt} c={c} b={b} f={f} onNotice={onNotice} />
      </section>

      <section className="panel mkt-sec"><h3><Film size={18} /> 6. Social media studio</h3>
        <div className="social-grid">
          <div><div className="panel-title"><h4>Reel script (15–20 s)</h4><button className="secondary no-print" onClick={() => copy(c.reelScript, onNotice, 'Reel script')}><Copy size={14} /></button></div><p className="caption">{c.reelScript || '—'}</p></div>
          <div><div className="panel-title"><h4>Facebook post</h4><button className="secondary no-print" onClick={() => copy(c.facebookPost, onNotice, 'Facebook post')}><Copy size={14} /></button></div><p className="caption">{c.facebookPost || '—'}</p></div>
          <div><div className="panel-title"><h4><MessageCircle size={14} /> WhatsApp message</h4><button className="secondary no-print" onClick={() => copy(c.whatsappMessage, onNotice, 'WhatsApp message')}><Copy size={14} /></button></div><div className="wa">{c.whatsappMessage || '—'}</div><p className="muted">Send only to customers who opted in to WhatsApp updates.</p></div>
        </div>
      </section>

      {c.offerIdeas && c.offerIdeas.length > 0 && <section className="panel mkt-sec"><h3><Tag size={18} /> 7. Smart offer ideas</h3>
        <div className="offers">{c.offerIdeas.map((o, i) => <div key={i}><span className="tag">{o.type}</span><b>{o.title}</b><p>{o.details}</p></div>)}</div>
        <p className="muted">Uses only items marked Available in your MENU sheet. Set combo prices yourself.</p>
      </section>}

      <section className="panel mkt-sec"><h3>8. Campaign strategy</h3>
        <table className="kv"><tbody>
          <Row k="Target age" v={c.strategy.targetAge} /><Row k="Geographic targeting" v={c.strategy.geoTargeting} />
          <Row k="Audience interests" v={c.strategy.interests} /><Row k="Best times to post" v={c.strategy.bestTimes.join(', ')} />
          <Row k="Ad formats" v={c.strategy.adFormats.join(', ')} /><Row k="Daily budget (your input)" v={inr(state.budget)} />
          <Row k="Total budget" v={inr(state.budget * b.durationDays)} /><Row k="Primary KPI" v={c.strategy.primaryKpi} /><Row k="Secondary KPI" v={c.strategy.secondaryKpi} />
        </tbody></table>
        <h4>{b.durationDays}-day content calendar</h4>
        <div className="calendar">{c.calendar.map(x => <div key={x.day}><span>Day {x.day}</span><b>{x.title}</b><p>{x.idea}</p></div>)}</div>
      </section>

      <section className="panel mkt-sec"><h3><Calculator size={18} /> 9. Campaign ROI simulator</h3>
        <RoiSimulator key={d.generatedAt} facts={f} brief={b} budget={state.budget} />
      </section>

      <section className="panel mkt-sec"><h3>10. What the data says</h3>
        <p>{c.dataNotes}</p>
        {f && <p className="muted">Demo data {dlabel(f.periodFrom)} – {dlabel(f.periodTo)}: average order value {inr(f.latestAverageOrderValue)} on {dlabel(f.latestDate)}{f.salesDeclineDays && f.salesDeclineDays.length ? '; gross sales fell on ' + f.salesDeclineDays.map(dlabel).join(', ') : ''}.</p>}
        <p className="status-line"><b>Status:</b> {state.status || 'Draft'} — {d.saved ? 'saved to your Campaign library. ' : ''}Nothing is published or paid for automatically. Generated {new Date(d.generatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.</p>
        {d.campaignId && <div className="no-print approve-bar">
          {state.status !== 'Approved' && <button className="primary small" onClick={() => decideCurrent('approve')}><CheckCircle2 size={14} /> Approve campaign</button>}
          {state.status !== 'Rejected' && <button className="secondary no" onClick={() => decideCurrent('reject')}><XCircle size={14} /> Reject</button>}
        </div>}
      </section>
    </div>}
    </>}
  </div>;
}
