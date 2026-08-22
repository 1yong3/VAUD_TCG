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
  const cards = await evalJS(`(() => {
    const els = [...document.querySelectorAll('div')];
    return els.filter(e => {
      const r = e.getBoundingClientRect();
      return r.width >= 100 && r.width <= 200 && r.height >= 140 && r.height <= 250 && r.x > 90 && r.width < r.height;
    }).map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), w: Math.round(r.width), h: Math.round(r.height), t: (e.textContent||'').trim().slice(0,14) }; }).slice(0,6);
  })()`);
  if (cards && cards.length) {
    await longPress(cards[0].x, cards[0].y);
    await sleep(1500);
    const preview = await evalJS(`(() => {
      const ch = document.documentElement.clientHeight;
      const big = [...document.querySelectorAll('div')].filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 180 && r.height > 280;
      });
      const infos = big.map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), t: (e.textContent||'').trim().slice(0,18) }; }).slice(0,6);
      const overlay = [...document.querySelectorAll('div')].filter(e => {
        const cs = getComputedStyle(e);
        return cs.position === 'fixed' && cs.backgroundColor.includes('0, 0, 0');
      }).length;
      return { ch, infos, overlay };
    })()`);
    console.log('LONGPRESS on:', JSON.stringify(cards[0]));
    const hint = await evalJS(`(() => {
      const els = [...document.querySelectorAll('div,span')];
      return els.filter(e => (e.textContent||'').includes('Toque para fechar'))
        .map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
    })()`);
    console.log('HINT:', JSON.stringify(hint));
    console.log('PREVIEW:', JSON.stringify(preview, null, 1));
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/opencode/deck_preview.png', Buffer.from(shot.result.data, 'base64'));
    console.log('saved /tmp/opencode/deck_preview.png');
  } else {
    console.log('NO CARDS FOUND');
  }
  ws.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
