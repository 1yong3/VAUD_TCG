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
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Page.navigate', { url: 'http://localhost:8081' });
  await sleep(15000);
  let r = await findRects('ENTRAR COMO CONVIDADO (OFFLINE)');
  if (r && r.length) await realClick(r[0].x, r[0].y);
  await sleep(7000);
  r = await findRects('LOCAL');
  if (r && r.length) await realClick(r[0].x, r[0].y);
  await sleep(7000);
  const opt = await evalJS(`(() => {
    const els = [...document.querySelectorAll('div,span')];
    const el = els.filter(e => (e.textContent||'').includes('Enfrente a máquina') && e.getBoundingClientRect().width > 80).map(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2 }; });
    return el[0];
  })()`);
  if (opt) await realClick(opt.x, opt.y);
  await sleep(9000);
  for (let i = 0; i < 10; i++) {
    const b = await evalJS(`[...document.querySelectorAll('div,span')].filter(e => { const t = (e.textContent||'').trim(); const r = e.getBoundingClientRect(); return (t === 'Passar' || t === 'Pronto' || t === 'Nenhum' || t === 'PRONTO') && r.width > 30 && r.width < 200 && r.height > 10; }).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent||'').trim(), x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), w: Math.round(r.width) }; })`);
    if (!b || !b.length) break;
    await realClick(b[0].x, b[0].y);
    await sleep(3000);
  }
  // measure hero compact cards: find elements containing 4 stat icons (atributo images) in stage area
  const heroes = await evalJS(`(() => {
    const imgs = [...document.querySelectorAll('img')].filter(i => /atributo_(fama|carisma|improviso|tecnica)/.test(i.src||''));
    const seen = new Set(); const out = [];
    for (const img of imgs) {
      const r = img.getBoundingClientRect();
      // walk up to find the card container (element with atributo fama at top-left of a block)
      let el = img.parentElement;
      for (let k = 0; el && k < 8; k++) {
        const er = el.getBoundingClientRect();
        if (er.width >= 100 && er.width <= 300 && er.height >= 150 && er.height <= 400) {
          const key = er.x.toFixed(0) + '-' + er.y.toFixed(0);
          if (!seen.has(key)) { seen.add(key); out.push({ t: (el.textContent||'').slice(0,16), x: Math.round(er.x), y: Math.round(er.y), w: Math.round(er.width), h: Math.round(er.height) }); }
          break;
        }
        el = el.parentElement;
      }
    }
    return out.slice(0, 8);
  })()`);
  console.log('heroes:', JSON.stringify(heroes, null, 1));
  ws.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
