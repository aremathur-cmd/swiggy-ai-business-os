import React, { useState } from 'react';
import { Megaphone, Copy, Download, AlertTriangle, Sparkles, Calculator, ImageIcon } from 'lucide-react';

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
      const r = await fetch('/api/ad-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ menuItem: b.menuItem, channel: b.channel, style }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.error || 'Image generation failed');
      const img = new Image();
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('Could not load image')); img.src = `data:${d.mimeType};base64,${d.image}`; });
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
      <button className="primary small" onClick={gen} disabled={st.loading}><ImageIcon size={14} /> {st.loading ? 'Creating image with Kling… (20–45 s)' : st.ad ? 'Regenerate image' : 'Generate ad image (Kling)'}</button>
      {st.ad && <button className="secondary" onClick={download}><Download size={14} /> Download JPG</button>}
    </div>
    {st.error && <p className="err-text no-print">Image unavailable: {st.error}</p>}
    {!st.ad && !st.loading && !st.error && <p className="muted no-print">Kling AI creates the food photo; the headline, offer, price and button are added on top as real text, so they are always spelled and priced correctly. {tall ? '1080×1920 (WhatsApp status).' : '1080×1350 (Instagram/Facebook feed).'}</p>}
    {st.ad && <img className={'adc-img' + (tall ? ' tall' : '')} src={st.ad} alt={'Ad creative for ' + b.menuItem} />}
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

      <section className="panel mkt-sec"><div className="panel-title"><h3>5. Ad image</h3><button className="secondary no-print" onClick={() => copy(c.imagePrompt, onNotice, 'Image prompt')}><Copy size={14} /> Copy</button></div>
        <p className="prompt">{c.imagePrompt}</p>
        <h4>Finished ad creative</h4>
        <AdComposer key={d.generatedAt} c={c} b={b} f={f} onNotice={onNotice} />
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
