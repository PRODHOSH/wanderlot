import { choose } from './ai.js';
import { BOARD, actor, apply, newGame, publicState } from './engine.js';
import { MAX_SEATS, addSeat, changeCash, changeLook, changeRule, newOptions } from './lobby.js';

// One online room. It owns the game, the dice and the bots; browsers only ask.
// There is no network or storage code here: callers pass in the time, deliver what lands in
// `outbox`, and save `data` when `dirty` is set.
const SECOND = 1000,
  MINUTE = 60 * SECOND,
  HOUR = 60 * MINUTE;
export const TIMING = {
  lobbyGrace: 30 * SECOND, // a refresh or a tunnel should not cost anyone their seat
  gameGrace: 20 * SECOND, // then a bot plays for them until they return
  botWait: 15 * SECOND, // longest a bot waits for slow screens to finish animating
  away: 3 * MINUTE, // a connected player who never moves
  empty: 6 * HOUR, // nobody connected
  idle: 24 * HOUR, // connected, but nothing has happened
};

export class Room {
  constructor(data, { seed }) {
    if (data?.game && data.game.v !== BOARD) data.game = null;
    this.data = data;
    this.seed = seed;
    this.outbox = [];
    this.dirty = false;
    this.seen = new Map();
  }

  static create(code, owner, name, now, tools) {
    const room = new Room({ code, seats: [], opts: newOptions(), game: null, touched: now }, tools);
    const seat = addSeat(room.data, 'human', name);
    Object.assign(seat, { key: owner, host: true, leftAt: now });
    room.dirty = true;
    return room;
  }

  // ---------- helpers ----------
  seat(key) {
    return this.data.seats.find(s => s.key === key);
  }
  get online() {
    return this.data.seats.filter(s => s.kind === 'human' && !s.leftAt);
  }
  get playing() {
    return !!this.data.game && this.data.game.phase !== 'over';
  }
  send(key, message) {
    this.outbox.push({ key, message });
  }
  toAll(message) {
    for (const s of this.online) this.send(s.key, message);
  }
  note(kind, name) {
    this.toAll({ t: 'note', kind, name, seats: this.publicSeats() });
  }
  touch(now) {
    this.data.touched = now;
    this.dirty = true;
  }
  // Keys are secret, so seats are copied field by field and never sent whole.
  publicSeats() {
    return this.data.seats.map(s => ({
      kind: s.kind,
      name: s.name,
      token: s.token,
      color: s.color,
      wear: s.wear,
      host: !!s.host,
      off: !!s.leftAt,
    }));
  }
  sendLobby() {
    const seats = this.publicSeats();
    for (const s of this.online)
      this.send(s.key, { t: 'lobby', seats, opts: this.data.opts, seat: this.data.seats.indexOf(s) });
  }
  sendGame(seat) {
    this.send(seat.key, {
      t: 'game',
      state: publicState(this.data.game),
      seats: this.publicSeats(),
      seat: this.data.seats.indexOf(seat),
    });
  }
  passHost() {
    const { seats } = this.data;
    if (seats.some(s => s.host && s.kind === 'human' && !s.leftAt)) return;
    const next = this.online[0];
    if (!next) return;
    seats.forEach(s => (s.host = s === next));
    this.note('host', next.name);
  }

  // ---------- coming and going ----------
  join(key, name, now) {
    let seat = this.seat(key);
    if (!seat) {
      if (this.data.game) return 'started';
      const { seats } = this.data;
      if (seats.length >= MAX_SEATS) {
        const bot = seats.findLastIndex(s => s.kind === 'bot');
        if (bot < 0) return 'full';
        seats.splice(bot, 1);
      }
      seat = addSeat(this.data, 'human', name);
      seat.key = key;
    }
    seat.leftAt = null;
    this.touch(now);
    this.passHost();
    if (!this.data.game) {
      this.sendLobby();
      return null;
    }
    this.wakeUp(seat, now);
    this.sendGame(seat);
    return null;
  }

  // The connection dropped. `quit` means they chose to leave, so nobody waits for them.
  leave(key, now, quit = false) {
    const seat = this.seat(key);
    if (!seat || (seat.leftAt && !quit)) return;
    const { seats, game } = this.data;
    seat.leftAt = now;
    this.touch(now);
    if (!game) {
      if (quit) seats.splice(seats.indexOf(seat), 1);
      this.passHost();
      return this.sendLobby();
    }
    if (!this.playing) return this.passHost();
    const player = game.players[seats.indexOf(seat)];
    if (!player.out) {
      this.note(quit ? 'quit' : 'lost', seat.name);
      if (quit) this.standIn(player, now);
    }
    this.passHost();
    this.startClock(now);
  }

  // A bot plays for a missing person until they come back.
  standIn(player, now) {
    player.bot = true;
    this.shareState([], now);
  }
  wakeUp(seat, now) {
    const player = this.data.game.players[this.data.seats.indexOf(seat)];
    if (!player?.bot) return this.startClock(now);
    player.bot = false;
    this.note('back', seat.name);
    this.shareState([], now);
  }

  // ---------- messages ----------
  receive(key, m, now) {
    const seat = this.seat(key);
    if (!seat || seat.leftAt) return;
    switch (m.t) {
      case 'seen':
        return this.markSeen(seat, m.n, now);
      case 'act':
        return this.act(seat, m, now);
      case 'back':
        return this.playing && this.wakeUp(seat, now);
      case 'quit':
        return this.leave(key, now, true);
      default:
        return this.editLobby(seat, m, now);
    }
  }

  editLobby(seat, m, now) {
    const { data } = this,
      other = Number.isInteger(m.seat) ? data.seats[m.seat] : null;
    if (m.t === 'again' && seat.host && data.game?.phase === 'over') {
      data.game = null;
      data.seats = data.seats.filter(s => !s.leftAt);
    } else if (data.game) return;
    else if (m.t === 'look' && (!other || other === seat)) changeLook(data, seat, m);
    else if (!seat.host) return;
    else if (m.t === 'look' && other.kind === 'bot') changeLook(data, other, m);
    else if (m.t === 'bot') addSeat(data, 'bot');
    else if (m.t === 'rule') changeRule(data, m.rule, m.on);
    else if (m.t === 'cash') changeCash(data, m.cash);
    else if (m.t === 'drop' && other && other !== seat) {
      data.seats.splice(m.seat, 1);
      if (other.kind === 'human') this.send(other.key, { t: 'no', why: 'removed' });
    } else if (m.t === 'start') return this.start(now);
    else return;
    this.touch(now);
    this.sendLobby();
  }

  start(now) {
    const { data } = this;
    data.seats = data.seats.filter(s => !s.leftAt);
    if (data.seats.length < 2) return this.sendLobby();
    data.game = newGame(
      data.seats.map(s => ({
        name: s.name,
        token: s.token,
        color: s.color,
        wear: s.wear,
        bot: s.kind === 'bot',
      })),
      { ...data.opts, seed: this.seed() },
    );
    this.seen.clear();
    this.touch(now);
    this.online.forEach(s => this.sendGame(s));
    this.startClock(now);
  }

  act(seat, m, now) {
    const { game, seats } = this.data;
    if (!this.playing) return;
    // A move made on an old view of the board is refused instead of doing something unexpected.
    if (m.n !== game.n) return this.sendGame(seat);
    const why = this.play({ ...m.a, p: seats.indexOf(seat) }, now);
    if (why) this.send(seat.key, { t: 'err', why });
  }

  // ---------- the game ----------
  play(move, now) {
    let result;
    try {
      // Fresh randomness for every move: past rolls can never be used to predict the next one.
      result = apply({ ...this.data.game, seed: this.seed() }, move);
    } catch (e) {
      if (e.constructor === Error) return e.message;
      console.error('move failed', move.type, e);
      return 'That move does not work';
    }
    this.data.game = result.state;
    this.touch(now);
    this.shareState(result.events, now);
    return null;
  }
  shareState(events, now) {
    this.dirty = true;
    this.toAll({ t: 'up', state: publicState(this.data.game), events });
    this.startClock(now);
  }
  startClock(now) {
    this.data.turnAt = now;
  }
  currentPlayer() {
    return this.playing ? this.data.game.players[actor(this.data.game)] : null;
  }

  // Screens report when they have caught up, so bots never race ahead of the animation.
  markSeen(seat, n, now) {
    if (!this.playing || !Number.isInteger(n)) return;
    this.seen.set(seat.key, n);
    this.moveBot(now, false);
  }
  moveBot(now, force) {
    const player = this.currentPlayer();
    if (!player?.bot || !this.online.length) return;
    const { game } = this.data;
    if (!force && this.online.some(s => (this.seen.get(s.key) ?? -1) !== game.n)) return;
    if (this.play({ ...choose(game, player.id), p: player.id }, now)) {
      // A bot must never be able to block the table.
      for (const type of ['end', 'pass', 'decline', 'roll', 'answer', 'bankrupt'])
        if (!this.play({ type, p: player.id }, now)) return;
    }
  }

  // ---------- time ----------
  isAway(seat) {
    return seat && !seat.leftAt && this.online.length > 1;
  }
  // The next moment something is due, or null when the room can sleep.
  nextDue() {
    const { data } = this,
      due = [this.online.length ? data.touched + TIMING.idle : data.touched + TIMING.empty];
    for (const [i, s] of data.seats.entries()) {
      if (!s.leftAt) continue;
      if (!data.game && this.online.length) due.push(s.leftAt + TIMING.lobbyGrace);
      const p = data.game?.players[i];
      if (this.playing && this.online.length && !p.bot && !p.out) due.push(s.leftAt + TIMING.gameGrace);
    }
    const player = this.currentPlayer();
    if (player && this.online.length) {
      if (player.bot) due.push(data.turnAt + TIMING.botWait);
      else if (this.isAway(data.seats[player.id])) due.push(data.turnAt + TIMING.away);
    }
    return Math.min(...due);
  }
  // Does everything that is due. Returns false when the room is finished and can be deleted.
  tick(now) {
    const { data } = this;
    if (now >= data.touched + (this.online.length ? TIMING.idle : TIMING.empty)) return false;
    if (!this.online.length) return true;
    if (!data.game) {
      const stay = data.seats.filter(s => !s.leftAt || now < s.leftAt + TIMING.lobbyGrace);
      if (stay.length < data.seats.length) {
        data.seats = stay;
        this.dirty = true;
        this.passHost();
        this.sendLobby();
      }
      return true;
    }
    if (!this.playing) return true;
    for (const [i, s] of data.seats.entries()) {
      const p = data.game.players[i];
      if (s.leftAt && !p.bot && !p.out && now >= s.leftAt + TIMING.gameGrace) this.standIn(p, now);
    }
    const player = this.currentPlayer();
    if (player.bot && now >= data.turnAt + TIMING.botWait) this.moveBot(now, true);
    else if (!player.bot && this.isAway(data.seats[player.id]) && now >= data.turnAt + TIMING.away) {
      this.note('away', player.name);
      this.standIn(player, now);
    }
    return true;
  }
}
