// Talks to an online room and keeps the connection alive. The server decides everything;
// this only sends requests and passes on what comes back.
const PING = 30_000,
  SILENCE = 70_000,
  HELLO = 10_000,
  FINAL = new Set([4000, 4001, 4002]);

export const newKey = () => crypto.randomUUID();

export async function createRoom(key, name) {
  const r = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, name }),
    signal: AbortSignal.timeout(HELLO),
  });
  if (!r.ok) throw new Error(r.status === 429 ? 'slow-down' : 'offline');
  return (await r.json()).code;
}

// `on` has message(m), down() when the line drops, up() when it returns, and closed(why).
export function connect(code, key, name, on) {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/rooms/${code}/socket`;
  let ws,
    heard = 0,
    tries = 0,
    retry,
    hello,
    done = false,
    ready = false,
    why = null;

  const finish = reason => {
    if (done) return;
    stop();
    on.closed(reason);
  };
  function open() {
    clearTimeout(retry);
    why = null;
    const s = (ws = new WebSocket(url));
    hello = setTimeout(() => s.close(), HELLO);
    s.onopen = () => {
      heard = Date.now();
      s.send(JSON.stringify({ t: 'hi', key, name }));
    };
    s.onmessage = e => {
      if (s !== ws) return;
      heard = Date.now();
      if (e.data === 'pong') return;
      const m = JSON.parse(e.data);
      if (m.t === 'no') return (why = m.why);
      clearTimeout(hello);
      if (tries && ready) on.up();
      tries = 0;
      ready = true;
      on.message(m);
    };
    s.onclose = e => {
      if (s !== ws || done) return;
      clearTimeout(hello);
      if (why || FINAL.has(e.code)) return finish(why || (e.code === 4001 ? 'replaced' : 'refused'));
      if (!ready && tries >= 3) return finish('offline');
      if (ready && !tries) on.down();
      // Spread retries out so a whole room does not return in the same instant.
      retry = setTimeout(open, Math.min(8000, 400 * 2 ** tries++) * (0.6 + Math.random() * 0.8));
    };
  }
  // A dead connection can look open for minutes, so replace it as soon as we notice.
  function check() {
    if (done) return;
    if (ws.readyState === 1 && Date.now() - heard < SILENCE) return ws.send('ping');
    if (ws.readyState === 0) return;
    if (ws.readyState === 1) ws.onclose({ code: 1006 });
    const dead = ws;
    open();
    dead.close();
  }
  const wake = () => document.hidden || check(),
    beat = setInterval(check, PING);
  addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  function stop() {
    done = true;
    clearInterval(beat);
    clearTimeout(retry);
    clearTimeout(hello);
    removeEventListener('online', wake);
    document.removeEventListener('visibilitychange', wake);
    ws.close();
  }
  const send = m => {
    if (ws.readyState !== 1) return false;
    ws.send(JSON.stringify(m));
    return true;
  };
  open();
  return {
    send,
    // Closing right after sending still delivers the message.
    leave() {
      send({ t: 'quit' });
      stop();
    },
  };
}
