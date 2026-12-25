import { DurableObject } from 'cloudflare:workers';
import { Room } from '../game/room.js';
import { hashKey, isKey } from './keys.js';

const MAX_SOCKETS = 24,
  MAX_WAITING = 12,
  MAX_MESSAGE = 2048,
  HELLO_TIME = 10_000,
  BURST = 40,
  PER_SECOND = 12;
// Close codes the browser understands. Any other close means "try again".
const CLOSE = { refused: 4000, replaced: 4001, tooMuch: 4002 };

const tools = { seed: () => crypto.getRandomValues(new Int32Array(1))[0] };

// Runs one room. Sockets hibernate, so a quiet table costs nothing and survives being
// unloaded from memory: everything needed to carry on is in storage.
export class GameRoom extends DurableObject {
  room = null;
  alarmAt = null;
  budgets = new WeakMap();

  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const data = await ctx.storage.get('room');
      if (!data) return;
      this.room = new Room(data, tools);
      this.alarmAt = await ctx.storage.getAlarm();
      // After a restart some connections may have vanished without saying so.
      for (const seat of data.seats)
        if (seat.key && !seat.leftAt && !this.socketOf(seat.key)) this.room.leave(seat.key, Date.now());
      await this.flush();
    });
  }

  async create(code, key, name) {
    if (this.room) return false;
    const owner = await hashKey(key);
    if (this.room) return false;
    this.room = Room.create(code, owner, name, Date.now(), tools);
    await this.flush();
    return true;
  }

  // ---------- sockets ----------
  who(ws) {
    return ws.deserializeAttachment() ?? {};
  }
  socketOf(key) {
    return this.ctx.getWebSockets().find(ws => this.who(ws).key === key);
  }

  fetch() {
    const [client, server] = Object.values(new WebSocketPair()),
      now = Date.now();
    if (!this.room) {
      server.accept();
      this.refuse(server, 'missing');
      return new Response(null, { status: 101, webSocket: client });
    }
    const all = this.ctx.getWebSockets(),
      waiting = all.filter(ws => this.who(ws).since);
    for (const ws of waiting) if (now - this.who(ws).since > HELLO_TIME) this.close(ws, CLOSE.refused);
    if (all.length >= MAX_SOCKETS || waiting.length >= MAX_WAITING)
      return new Response(null, { status: 503 });
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ since: now });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE || !this.withinBudget(ws))
      return this.close(ws, CLOSE.tooMuch);
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object' || !this.room) return;
    const { key } = this.who(ws);
    if (key) this.room.receive(key, m, Date.now());
    else if (m.t === 'hi') await this.hello(ws, m);
    await this.flush();
  }

  async hello(ws, { key, name }) {
    if (!isKey(key)) return this.refuse(ws, 'bad-key');
    const id = await hashKey(key);
    if (ws.readyState !== WebSocket.OPEN || !this.room || this.who(ws).key) return;
    const old = this.socketOf(id);
    if (old) {
      old.serializeAttachment({});
      this.close(old, CLOSE.replaced);
    }
    ws.serializeAttachment({ key: id });
    const why = this.room.join(id, name, Date.now());
    if (!why) return;
    ws.serializeAttachment({});
    this.refuse(ws, why);
  }

  async webSocketClose(ws) {
    // Answer the goodbye, or the browser waits ten seconds before it believes the line is closed
    try {
      ws.close(1000);
    } catch {
      // Already closed on both sides.
    }
    await this.gone(ws);
  }
  async webSocketError(ws) {
    await this.gone(ws);
  }
  async gone(ws) {
    const { key } = this.who(ws);
    if (!key || !this.room) return;
    ws.serializeAttachment({});
    this.room.leave(key, Date.now());
    await this.flush();
  }

  refuse(ws, why) {
    this.deliver(ws, { t: 'no', why });
    this.close(ws, CLOSE.refused);
  }
  close(ws, code) {
    try {
      ws.close(code);
    } catch {
      // Already closed.
    }
  }
  deliver(ws, message) {
    try {
      ws.send(typeof message === 'string' ? message : JSON.stringify(message));
    } catch {
      // It is closing; webSocketClose will follow.
    }
  }
  withinBudget(ws) {
    const now = Date.now(),
      b = this.budgets.get(ws) ?? { left: BURST, at: now };
    b.left = Math.min(BURST, b.left + ((now - b.at) / 1000) * PER_SECOND) - 1;
    b.at = now;
    this.budgets.set(ws, b);
    return b.left >= 0;
  }

  // ---------- saving and time ----------
  async alarm() {
    this.alarmAt = null;
    if (!this.room) return;
    if (this.room.tick(Date.now())) return this.flush();
    this.room = null;
    for (const ws of this.ctx.getWebSockets()) {
      ws.serializeAttachment({});
      this.refuse(ws, 'expired');
    }
    await this.ctx.storage.deleteAll();
  }

  // Save first, then tell everyone. An existing earlier alarm is kept: it looks again when it
  // rings, which avoids a storage write for every move.
  async flush() {
    const { room, ctx } = this;
    if (!room) return;
    if (room.dirty) {
      room.dirty = false;
      ctx.storage.put('room', room.data);
    }
    const due = Math.max(room.nextDue(), Date.now() + 1000);
    if (this.alarmAt == null || due < this.alarmAt) {
      this.alarmAt = due;
      ctx.storage.setAlarm(due);
    }
    const sockets = new Map(ctx.getWebSockets().map(ws => [this.who(ws).key, ws]));
    for (const { key, message } of room.outbox.splice(0)) {
      const ws = sockets.get(key);
      if (!ws) continue;
      this.deliver(ws, message);
      if (message.t !== 'no') continue;
      ws.serializeAttachment({});
      this.close(ws, CLOSE.refused);
    }
  }
}
