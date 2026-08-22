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
  const findRects = async txt => evalJS(`(() => {
    const els = [...document.querySelectorAll('div,span')];
    return els.filter(e => (e.textContent||'').trim() === ${JSON.stringify(txt)} && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0)
      .map(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
  })()`);
  const realClick = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  return { ws, send, evalJS, findRects, realClick };
}
async function main() {
  const { ws, send, evalJS, findRects, realClick } = await connect();
  const W = Number(process.argv[2]), H = Number(process.argv[3]);
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://localhost:8081' });
  await sleep(15000);
  let r = await findRects('ENTRAR COMO CONVIDADO (OFFLINE)');
  if (r && r.length) await realClick(r[0].x, r[0].y);
  await sleep(7000);
  r = await findRects('LOCAL');
  if (r && r.length) await realClick(r[0].x, r[0].y);
  await sleep(7000);
  // Click COMPUTADOR option (Enfrente a máquina)
  const opt = await evalJS(`(() => {
    const els = [...document.querySelectorAll('div,span')];
    const el = els.filter(e => (e.textContent||'').includes('Enfrente a máquina') && e.getBoundingClientRect().width > 80).map(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2, w: Math.round(r.width), h: Math.round(r.height) }; });
    return el[0];
  })()`);
  console.log('computador opt:', JSON.stringify(opt));
  if (opt) await realClick(opt.x, opt.y);
  await sleep(9000);
  let txt = await evalJS(`document.body ? document.body.innerText.slice(0, 200) : ''`);
  console.log('screen:', JSON.stringify(txt.slice(0, 150)));
  // If pregame, look for PRONTO
  let btn = await evalJS(`[...document.querySelectorAll('div,span')].filter(e => { const t = (e.textContent||'').trim(); const r = e.getBoundingClientRect(); return t === 'PRONTO' && r.width > 30 && r.width < 200 && r.height > 10; }).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent||'').trim(), x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), w: Math.round(r.width) }; })`);
  console.log('pronto:', JSON.stringify(btn));
  for (let i = 0; i < 3 && btn && btn.length; i++) {
    await realClick(btn[0].x, btn[0].y);
    await sleep(4000);
    btn = await evalJS(`[...document.querySelectorAll('div,span')].filter(e => { const t = (e.textContent||'').trim(); const r = e.getBoundingClientRect(); return t === 'PRONTO' && r.width > 30 && r.width < 200 && r.height > 10; }).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent||'').trim(), x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), w: Math.round(r.width) }; })`);
  }
  // advance pass/pick phases
  for (let i = 0; i < 8; i++) {
    const b = await evalJS(`[...document.querySelectorAll('div,span')].filter(e => { const t = (e.textContent||'').trim(); const r = e.getBoundingClientRect(); return (t === 'Passar' || t === 'Pronto' || t === 'Nenhum') && r.width > 30 && r.width < 200 && r.height > 10; }).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent||'').trim(), x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), w: Math.round(r.width) }; })`);
    if (!b || !b.length) break;
    await realClick(b[0].x, b[0].y);
    await sleep(3000);
  }
  const heroes = await evalJS(`(() => {
    const els = [...document.querySelectorAll('div')];
    const out = [];
    for (const e of els) {
      const r = e.getBoundingClientRect();
      if (r.height > 200 && r.height < 400 && r.width > 120 && r.width < 260 && r.y > 100 && r.y < 800 && /\\d{2}/.test(e.textContent||'')) {
        out.push({ t: (e.textContent||'').slice(0,16), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
      }
    }
    return out.slice(0, 6);
  })()`);
  console.log('heroes:', JSON.stringify(heroes, null, 1));
  ws.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
