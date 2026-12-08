const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));
app.get("/health", (_req, res) => res.json({ ok: true, name: "GOD-FIELD" }));

const rooms = new Map();
const modePresence = new Map();
const modeNames = ["training", "hidden", "duel"];
const MAX_ROOM_PLAYERS = 9;
function getModeCounts() {
  const counts = { training: 0, hidden: 0, duel: 0 };
  for (const mode of modePresence.values()) if (modeNames.includes(mode)) counts[mode]++;
  return counts;
}
function publishModeCounts() { io.emit("mode:counts", getModeCounts()); }
function roomSummary(room) {
  return { roomId: room.id, name: room.name, count: room.players.length, max: MAX_ROOM_PLAYERS, hostSocketId: room.host,
    players: room.players.map((p, index) => ({ index, name: p.name, host: p.id === room.host })) };
}
function publishRoom(room) { io.to(room.id).emit("room:lobby", roomSummary(room)); }
function leaveRoom(socket) {
  for (const [id, room] of rooms) {
    const oldRoomIndex = room.players.findIndex(p => p.id === socket.id);
    if (oldRoomIndex < 0) continue;
    const oldTurnSocket = room.state?.players?.[room.state.turnIndex]?.socketId;
    const pending = room.state?.pending;
    room.players = room.players.filter(p => p.id !== socket.id);
    socket.leave(id);
    if (!room.players.length) { rooms.delete(id); continue; }
    if (room.host === socket.id) room.host = room.players[0].id;
    if (room.state) {
      const oldPlayers = room.state.players;
      const removedStateIndex = oldPlayers.findIndex(p => p.socketId === socket.id);
      room.state.players = oldPlayers.filter(p => p.socketId !== socket.id);
      if (room.state.players.length < 2) {
        room.state = null;
      } else {
        let turn = room.state.turnIndex;
        if (removedStateIndex >= 0 && removedStateIndex < turn) turn--;
        if (oldTurnSocket === socket.id) {
          if (pending) {
            const attacker = room.state.players.findIndex(p => p.socketId === oldPlayers[pending.attackerIndex]?.socketId);
            turn = attacker >= 0 ? attacker : Math.max(0, Math.min(turn, room.state.players.length - 1));
          }
          room.state.pending = null;
          room.state.turnNumber = (room.state.turnNumber || 1) + 1;
        } else if (pending && oldPlayers[pending.targetIndex]?.socketId === socket.id) {
          const attacker = room.state.players.findIndex(p => p.socketId === oldPlayers[pending.attackerIndex]?.socketId);
          turn = attacker >= 0 ? attacker : Math.max(0, Math.min(turn, room.state.players.length - 1));
          room.state.pending = null;
        }
        room.state.turnIndex = Math.max(0, Math.min(turn, room.state.players.length - 1));
        const alive = room.state.players.map((p, i) => ({ p, i })).filter(x => x.p.alive && x.p.hp > 0);
        if (alive.length <= 1) {
          room.state.over = true;
          room.state.winner = alive.length ? alive[0].i : -1;
        }
      }
    }
    publishRoom(room);
    if (room.state) sendGameState(room);
  }
}
function sendGameState(room) {
  if (!room.state) return;
  for (const player of room.players) {
    const state = JSON.parse(JSON.stringify(room.state));
    state.players.forEach(p => { if (p.socketId !== player.id) p.hand = []; });
    io.to(player.id).emit("game:state", state);
  }
}
io.on("connection", socket => {
  publishModeCounts();
  socket.on("player:name", name => { socket.data.playerName = String(name || "預言者").slice(0, 16); });
  socket.on("mode:set", mode => {
    if (mode !== null && !modeNames.includes(mode)) return;
    if (mode === null) modePresence.delete(socket.id); else modePresence.set(socket.id, mode);
    publishModeCounts();
  });
  socket.on("room:enter", ({ roomId, name }) => {
    const code = String(roomId ?? "");
    if (!code.length || Array.from(code).length > 64) return socket.emit("room:error", { message: "ルームコードは1〜64文字で入力してください。" });
    const playerName = String(name || socket.data.playerName || "預言者").slice(0, 16);
    let room = rooms.get(code);
    if (room) {
      if (room.state) return socket.emit("room:error", { message: "この部屋の対戦は既に始まっています。" });
      if (room.players.some(p => p.id === socket.id)) {
        return socket.emit("room:joined", { ...roomSummary(room), isHost: room.host === socket.id });
      }
      if (room.players.length >= MAX_ROOM_PLAYERS) return socket.emit("room:error", { message: "この部屋は満員です（最大9人）。" });
      leaveRoom(socket);
      room.players.push({ id: socket.id, name: playerName });
      socket.join(code);
      socket.emit("room:joined", { ...roomSummary(room), isHost: false });
      publishRoom(room);
      return;
    }
    leaveRoom(socket);
    room = { id: code, name: "隠れ乱闘", host: socket.id,
      players: [{ id: socket.id, name: playerName }], state: null };
    rooms.set(code, room);
    socket.join(code);
    socket.emit("room:created", { ...roomSummary(room), isHost: true });
    publishRoom(room);
  });
  socket.on("room:leave", () => leaveRoom(socket));
  socket.on("room:start", initialState => {
    const room = [...rooms.values()].find(r => r.host === socket.id);
    if (!room || room.state || room.players.length < 2) return socket.emit("room:error", { message: "対戦開始には2人以上必要です。" });
    if (!initialState || !Array.isArray(initialState.players) || initialState.players.length !== room.players.length) return;
    room.state = { ...initialState, players: initialState.players.map((p, i) => ({ ...p, socketId: room.players[i].id, name: room.players[i].name })) };
    room.state.turnIndex = 0; room.state.pending = null; room.state.over = false;
    io.to(room.id).emit("room:started", { roomId: room.id });
    sendGameState(room);
  });

  socket.on("game:trade:buy", payload => {
    const room = [...rooms.values()].find(r => r.players.some(p => p.id === socket.id));
    if (!room?.state || room.state.pending || room.state.tradeOffer) return;
    const actorIndex = room.players.findIndex(p => p.id === socket.id);
    if (room.state.turnIndex !== actorIndex) return;
    const targetIndex = Number(payload?.targetIndex);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.state.players.length || targetIndex === actorIndex) return;
    const buyer = room.state.players[actorIndex], target = room.state.players[targetIndex];
    const tradeCard = buyer.hand.find(c => c.uid === payload?.tradeUid && c.id === "tradeBuy");
    if (!tradeCard || !target.alive || !target.hand.length) return;
    const offered = target.hand[Math.floor(Math.random() * target.hand.length)];
    room.state.tradeOffer = { buyerIndex: actorIndex, targetIndex, tradeUid: tradeCard.uid, itemUid: offered.uid };
    socket.emit("game:trade:offer", { buyerIndex: actorIndex, targetIndex, card: offered, price: Number(offered.price ?? (offered.kind === "miracle" ? 0 : 5)) });
  });
  socket.on("game:trade:accept", payload => {
    const room = [...rooms.values()].find(r => r.players.some(p => p.id === socket.id));
    const offer = room?.state?.tradeOffer;
    if (!room?.state || !offer || room.state.players[offer.buyerIndex]?.socketId !== socket.id || room.state.turnIndex !== offer.buyerIndex) return;
    const buyer = room.state.players[offer.buyerIndex], target = room.state.players[offer.targetIndex];
    const itemIndex = target?.hand?.findIndex(c => c.uid === offer.itemUid) ?? -1;
    const tradeIndex = buyer.hand.findIndex(c => c.uid === offer.tradeUid);
    const replacement = payload?.replacementCard;
    if (tradeIndex < 0 || !replacement || typeof replacement !== "object") return;
    buyer.hand.splice(tradeIndex, 1);
    if (payload?.accept === true && itemIndex >= 0) {
      const item = target.hand[itemIndex], price = Math.max(0, Number(item.price ?? (item.kind === "miracle" ? 0 : 5)));
      if (buyer.money >= price) {
        buyer.money -= price; target.money = Math.min(99, target.money + price);
        target.hand.splice(itemIndex, 1); buyer.hand.push(item);
      }
    }
    if (buyer.hand.length < 18) buyer.hand.push(replacement);
    room.state.tradeOffer = null;
    let next = offer.buyerIndex;
    for (let n = 1; n <= room.state.players.length; n++) {
      const i = (offer.buyerIndex + n) % room.state.players.length;
      if (room.state.players[i]?.alive && room.state.players[i].hp > 0) { next = i; break; }
    }
    room.state.turnIndex = next; room.state.turnNumber = (room.state.turnNumber || 1) + 1;
    sendGameState(room);
  });
  socket.on("game:trade:sell", payload => {
    const room = [...rooms.values()].find(r => r.players.some(p => p.id === socket.id));
    if (!room?.state || room.state.pending || room.state.tradeOffer) return;
    const actorIndex = room.players.findIndex(p => p.id === socket.id);
    if (room.state.turnIndex !== actorIndex) return;
    const targetIndex = Number(payload?.targetIndex);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.state.players.length || targetIndex === actorIndex) return;
    const seller = room.state.players[actorIndex], buyer = room.state.players[targetIndex];
    const tradeIndex = seller.hand.findIndex(c => c.uid === payload?.tradeUid && c.id === "tradeSell");
    const itemIndex = seller.hand.findIndex(c => c.uid === payload?.itemUid && c.uid !== payload?.tradeUid);
    const replacement = payload?.replacementCard;
    if (tradeIndex < 0 || itemIndex < 0 || !replacement || !buyer.alive) return;
    const item = seller.hand[itemIndex], price = Math.max(0, Number(item.price ?? (item.kind === "miracle" ? 0 : 5)));
    seller.hand.splice(Math.max(tradeIndex, itemIndex), 1);
    seller.hand.splice(Math.min(tradeIndex, itemIndex), 1);
    seller.hand.push(replacement);
    let left = price;
    const yen = Math.min(buyer.money, left); buyer.money -= yen; left -= yen;
    const mp = Math.min(buyer.mp, left); buyer.mp -= mp; left -= mp;
    if (left > 0) buyer.hp = Math.max(0, buyer.hp - left);
    if (buyer.hp <= 0) buyer.alive = false;
    seller.money = Math.min(99, seller.money + price);
    buyer.hand.push(item);
    let next = actorIndex;
    for (let n = 1; n <= room.state.players.length; n++) {
      const i = (actorIndex + n) % room.state.players.length;
      if (room.state.players[i]?.alive && room.state.players[i].hp > 0) { next = i; break; }
    }
    room.state.turnIndex = next; room.state.turnNumber = (room.state.turnNumber || 1) + 1;
    const alive = room.state.players.map((p, i) => ({ p, i })).filter(x => x.p.alive && x.p.hp > 0);
    if (alive.length <= 1) { room.state.over = true; room.state.winner = alive.length ? alive[0].i : -1; }
    sendGameState(room);
  });
  socket.on("game:update", incoming => {
    const room = [...rooms.values()].find(r => r.players.some(p => p.id === socket.id));
    if (!room || !room.state || !incoming || !Array.isArray(incoming.players)) return;
    const actorIndex = room.players.findIndex(p => p.id === socket.id);
    if (room.state.players[room.state.turnIndex]?.socketId !== socket.id) return;
    if (incoming.players.length !== room.state.players.length) return;
    const next = JSON.parse(JSON.stringify(incoming));
    next.players = room.state.players.map((old, i) => {
      const changed = next.players[i] || {};
      return { ...old, hp: Number(changed.hp), mp: Number(changed.mp), money: Number(changed.money),
        alive: changed.alive !== false, miracles: Array.isArray(changed.miracles) ? changed.miracles : old.miracles,
        hand: i === actorIndex && Array.isArray(changed.hand) ? changed.hand : old.hand };
    });
    next.players.forEach(p => { p.hp = Math.max(0, Math.min(99, Number.isFinite(p.hp) ? p.hp : 0)); p.mp = Math.max(0, Math.min(99, Number.isFinite(p.mp) ? p.mp : 0)); p.money = Math.max(0, Math.min(99, Number.isFinite(p.money) ? p.money : 0)); if (!p.hp) p.alive = false; });
    next.turnIndex = Math.max(0, Math.min(room.players.length - 1, Number(next.turnIndex) || 0));
    room.state = next; sendGameState(room);
  });
  socket.on("disconnect", () => {
    modePresence.delete(socket.id); publishModeCounts(); leaveRoom(socket);
  });
});
const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => console.log(`GOD-FIELD listening on ${PORT}`));
