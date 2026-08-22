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
  await send('Network.enable');
  // Fetch the web bundle from WITHIN the Chrome page and search for the multiplier
  const res = await evalJS(`(async () => {
    try {
      const r = await fetch('http://localhost:8081/index.bundle?platform=web&dev=true&hot=false&lazy=true&transform.engine=hermes&transform.routerRoot=app&unstable_transformProfile=hermes-stable&cb=' + Date.now());
      const txt = await r.text();
      const count13 = (txt.match(/STAGE_SCALE \\* 1\\.3/g) || []).length;
      const count10 = (txt.match(/STAGE_SCALE \\* 1\\.0/g) || []).length;
      const idx = txt.indexOf('STAGE_SCALE * 1.3');
      return { len: txt.length, count13, count10, snippet: idx >= 0 ? txt.slice(idx - 40, idx + 20) : null };
    } catch (e) { return { err: String(e) }; }
  })()`);
  console.log('bundle check:', JSON.stringify(res, null, 1));
  ws.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
