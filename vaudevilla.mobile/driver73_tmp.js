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
  // Inspect the React fiber of elements containing hero names on the battlefield
  const res = await evalJS(`(() => {
    const heroNames = ['Mandrake', 'Acrobata', 'Palhaço', 'Bingo', 'Dama'];
    const els = [...document.querySelectorAll('div')];
    const found = [];
    for (const e of els) {
      const t = (e.textContent||'').trim();
      if (heroNames.some(n => t.startsWith(n) && t.length < 30)) {
        const r = e.getBoundingClientRect();
        if (r.width > 50 && r.y > 50) {
          found.push({ t: t.slice(0,20), y: Math.round(r.y), x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height) });
          if (found.length >= 8) break;
        }
      }
    }
    return found;
  })()`);
  console.log('hero cards:', JSON.stringify(res, null, 1));
  // Walk fibers to find scale props
  const fibers = await evalJS(`(() => {
    const heroNames = ['Mandrake', 'Acrobata'];
    const els = [...document.querySelectorAll('div')];
    let target = null;
    for (const e of els) {
      const t = (e.textContent||'').trim();
      if (heroNames.some(n => t.startsWith(n))) { target = e; break; }
    }
    if (!target) return { err: 'not found' };
    const out = [];
    const keyName = Object.keys(target).find(k => k.startsWith('__reactFiber$'));
    if (!keyName) return { err: 'no fiber' };
    let f = target[keyName];
    for (let i = 0; i < 30 && f; i++) {
      const t = f.type && (f.type.name || f.type.displayName) || (typeof f.type === 'string' ? 'dom:' + f.type : 'anon');
      const scale = f.memoizedProps && f.memoizedProps.scale;
      out.push({ i, t, scale });
      f = f.return;
    }
    return out;
  })()`);
  console.log('fiber walk:', JSON.stringify(fibers, null, 1));
  ws.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
