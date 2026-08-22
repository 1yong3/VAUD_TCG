const http = require('http');
const WebSocket = require('ws');
function get(u) { return new Promise((res, rej) => { http.get(u, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(d)); }).on('error', rej); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function connect() {
  const list = JSON.parse(await get('http://localhost:9222/json/list'));
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 256 * 1024 * 1024 });
  let id = 0; const pending = new Map();
  ws.on('message', raw => { const m = JSON.parse(raw); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise(res => { const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params })); });
  await new Promise(r => ws.on('open', r));
  const evalJS = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) { console.error('EVAL ERR:', JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return undefined; }
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  return { ws, send, evalJS };
}
async function main() {
  const { ws, send, evalJS } = await connect();
  await send('Page.enable');
  // Fetch bundle and extract the STAGE_SCALE definition
  const defs = await evalJS(`(async () => {
    const r = await fetch('http://localhost:8081/index.bundle?platform=web&dev=true&hot=false&lazy=true&transform.engine=hermes&transform.routerRoot=app&unstable_transformProfile=hermes-stable&cb=' + Date.now());
    const txt = await r.text();
    const out = {};
    const grab = (label, re) => { const m = txt.match(re); out[label] = m ? m[0].slice(0, 120) : null; };
    grab('stageScale', /isSmallScreen\s*\?\s*1\.[0-9]+\s*:\s*isTablet[^;]{0,60}/);
    grab('small', /isSmallScreen\s*=\s*SW\s*[<][=]?\s*[0-9]+/);
    grab('fit', /FIT_SCALE\s*=\s*[^;]{0,80}/);
    grab('renderSlot', /const renderSlot = \(slot, idx, isMine, cardScale = 1[^)]*\)/);
    const idx13 = txt.lastIndexOf('STAGE_SCALE * 1.3');
    out.last13 = txt.slice(idx13 - 120, idx13 + 30);
    return out;
  })()`);
  console.log('defs:', JSON.stringify(defs, null, 1));
  // Also read inline styles of the actual hero card on field
  const styles = await evalJS(`(() => {
    const els = [...document.querySelectorAll('div')];
    const out = [];
    for (const e of els) {
      const t = (e.textContent||'').trim();
      if (t.startsWith('Mandrake')) {
        const r = e.getBoundingClientRect();
        out.push({ t: t.slice(0,12), w: e.style.width, h: e.style.height, minW: e.style.minWidth, minH: e.style.minHeight,
          transform: (e.style.transform||'').slice(0,40), y: Math.round(r.y), parent: e.parentElement ? (e.parentElement.style.width + '/' + e.parentElement.style.height + ' tr:' + (e.parentElement.style.transform||'').slice(0,30)) : 'none' });
      }
    }
    return out;
  })()`);
  console.log('mandrake styles:', JSON.stringify(styles, null, 1));
  ws.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
