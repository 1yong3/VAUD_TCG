const http = require('http');
const WebSocket = require('ws');
const fs = require('fs');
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
  const longPress = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(900);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  return { ws, send, evalJS, findRects, realClick, longPress };
}
async function main() {
  const { ws, send, evalJS, findRects, realClick, longPress } = await connect();
  const W = Number(process.argv[2]), H = Number(process.argv[3]);
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://localhost:8081' });
  await sleep(15000);
  let r = await findRects('ENTRAR COMO CONVIDADO (OFFLINE)');
  if (r && r.length) await realClick(r[0].x, r[0].y);
  await sleep(7000);
  r = await findRects('CRIAR DECK');
  if (r && r.length) await realClick(r[0].x, r[0].y);
  await sleep(7000);
  const out = await evalJS(`(() => ({
    sh: document.documentElement.scrollHeight,
    ch: document.documentElement.clientHeight,
    hasTitle: [...document.querySelectorAll('div,span')].some(e => (e.textContent||'').includes('Deck Espetáculo')),
  }))()`);
  console.log('STATE1:', JSON.stringify(out));
  const cardRects = await evalJS(`(() => {
    const els = [...document.querySelectorAll('div')];
    const names = els.filter(e => e.getBoundingClientRect().width > 50 && e.getBoundingClientRect().height > 60 && /Malabares|Palhaço|Nevoeiro|Trapézio|A Máquina|Bailarina|Mágico|Equilibrista/.test(e.textContent||''));
    return names.map(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2, w: Math.round(r.width), h: Math.round(r.height), t: (e.textContent||'').slice(0,20) }; }).slice(0,5);
  })()`);
  console.log('CARDS:', JSON.stringify(cardRects));
  if (cardRects && cardRects.length) {
    await longPress(cardRects[0].x, cardRects[0].y);
    await sleep(1500);
    const preview = await evalJS(`(() => {
      const els = [...document.querySelectorAll('div')];
      const big = els.filter(e => e.getBoundingClientRect().width > 150 && e.getBoundingClientRect().height > 200);
      return big.map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), t: (e.textContent||'').trim().slice(0,16) }; }).slice(0,6);
    })()`);
    console.log('PREVIEW:', JSON.stringify(preview));
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/opencode/deck_preview.png', Buffer.from(shot.result.data, 'base64'));
    console.log('saved /tmp/opencode/deck_preview.png');
  }
  ws.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
