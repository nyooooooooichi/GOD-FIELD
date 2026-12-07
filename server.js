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
function getModeCounts() {
  const counts = { training: 0, hidden: 0, duel: 0 };
  for (const mode of modePresence.values()) if (modeNames.includes(mode)) counts[mode]++;
  return counts;
}
function publishModeCounts() { io.emit("mode:counts", getModeCounts()); }

io.on("connection", (socket) => {
  publishModeCounts();
  socket.on("mode:set", (mode) => {
    if (mode !== null && !modeNames.includes(mode)) return;
    if (mode === null) modePresence.delete(socket.id);
    else modePresence.set(socket.id, mode);
    publishModeCounts();
  });
  socket.on("room:create", ({ name }) => {
    const roomId = Math.random().toString(36).slice(2, 8).toUpperCase();
    rooms.set(roomId, { name: (name || "無名の戦場").slice(0, 20), players: [socket.id] });
    socket.join(roomId);
    socket.emit("room:created", { roomId, name: rooms.get(roomId).name });
  });

  socket.on("room:join", ({ roomId }) => {
    const room = rooms.get(String(roomId || "").toUpperCase());
    if (!room || room.players.length >= 2) {
      socket.emit("room:error", { message: "部屋が見つからないか、満員です。" });
      return;
    }
    room.players.push(socket.id);
    socket.join(String(roomId).toUpperCase());
    io.to(String(roomId).toUpperCase()).emit("room:updated", { count: room.players.length });
  });

  socket.on("disconnect", () => {
    modePresence.delete(socket.id);
    publishModeCounts();
    for (const [id, room] of rooms) {
      room.players = room.players.filter((player) => player !== socket.id);
      if (room.players.length === 0) rooms.delete(id);
      else io.to(id).emit("room:updated", { count: room.players.length });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => console.log(`GOD-FIELD listening on ${PORT}`));
