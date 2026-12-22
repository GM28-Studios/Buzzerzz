"use strict";
const http = require("node:http");
const {randomBytes, randomInt} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const rooms = new Map();
const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const idleLimit = 4 * 60 * 60 * 1000;
const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]]
].map(([url, [name, mime]]) => [url, {mime, bytes: fs.readFileSync(path.join(__dirname, "public", name))}]));

function send(res, status, data) {
  res.writeHead(status, {"Content-Type": "application/json", "Cache-Control": "no-store"});
  res.end(JSON.stringify(data));
}

function settings(body) {
  const {mode, seconds} = body;
  const names = Array.isArray(body.names) ? body.names : [];
  if (!["teams", "individual"].includes(mode) || !Number.isInteger(seconds) || seconds < 5 || seconds > 120) return;
  if (mode === "teams" && (names.length < 2 || names.length > 6 ||
    names.some(name => typeof name !== "string" || !name.trim() || name.length > 30) ||
    new Set(names.map(name => name.trim().toLowerCase())).size !== names.length)) return;
  return {mode, seconds, teams: mode === "teams" ? names.map(name => ({name: name.trim()})) : []};
}

function startNext(room) {
  room.active = room.queue.find(entry => !entry.used) || null;
  room.phase = room.active ? "answer" : "open";
  room.deadline = room.active ? Date.now() + room.seconds * 1000 : 0;
  if (room.active) room.active.used = true;
  room.version++;
}

function close(room) {
  room.active = null;
  room.phase = "closed";
  room.deadline = 0;
  room.version++;
}

function state(room, token) {
  const {code, mode, seconds, teams, phase, round, deadline, result, version} = room;
  const queue = room.queue.map(({name, team, attempt, used}) => ({name, team, attempt, used}));
  const active = room.active ? {name: room.active.name, attempt: room.active.attempt} : null;
  const me = room.players.get(token);
  const floorTime = Boolean(me && room.floorTime.has(me.team));
  const canUseFloorTime = floorTime && room.active?.team === me.team;
  return {now: Date.now(), state: {code, mode, seconds, teams, phase, round, deadline, result, version,
    queue, active, answer: active?.attempt, me, floorTime, canUseFloorTime, floorTimeUsed: room.floorTimeUsed}};
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 8192) throw new Error("Request is too large.");
  }
  const value = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request.");
  return value;
}

function action(res, room, token, body) {
  const host = token === room.host;
  const player = room.players.get(token);
  const {type, round, answer} = body;
  if (["settings", "open", "close", "correct", "wrong", "end"].includes(type) && !host) {
    return send(res, 403, {error: "Only the host can do that."});
  }
  if (type === "end") {
    rooms.delete(room.code);
    return send(res, 200, {ended: true});
  }
  if (type === "leave" && player) {
    room.players.delete(token);
    room.queue = room.queue.filter(entry => entry.token !== token || entry.used);
    if (room.active?.token === token) startNext(room);
    room.version++;
    return send(res, 200, {ended: true});
  }
  if (type === "settings" && room.round === 0) {
    const updated = settings(body);
    if (!updated) return send(res, 400, {error: "Check the room settings."});
    const previousMode = room.mode;
    Object.assign(room, updated);
    Array.from(room.players.values()).forEach((entry, index) => {
      if (room.mode === "individual") entry.team = room.nextIndividual++;
      else if (previousMode !== "teams" || entry.team >= room.teams.length) entry.team = index % room.teams.length;
    });
    room.version++;
  } else if (type === "open" && round === room.round && room.phase === "closed") {
    room.round++;
    room.result = "";
    room.floorTimeUsed = null;
    room.queue = [];
    room.phase = "open";
    room.version++;
  } else if (type === "close" && round === room.round && room.phase !== "closed") {
    close(room);
  } else if ((type === "correct" || type === "wrong") && round === room.round && room.active?.attempt === answer && room.active) {
    if (type === "wrong") startNext(room);
    else {
      const team = room.active.team;
      const earned = !room.floorTime.has(team);
      room.floorTime.add(team);
      room.result = room.active.name + (earned ? " answered correctly and earned a Floor Time drop!" : " answered correctly.");
      close(room);
    }
  } else if (type === "floorTime" && player && round === room.round && room.active &&
      room.active.attempt === answer && room.active.team === player.team && room.floorTime.has(player.team)) {
    room.floorTime.delete(player.team);
    room.deadline += 5000;
    room.floorTimeUsed = room.active.attempt;
    room.version++;
  } else if (type === "buzz" && player && round === room.round && room.phase !== "closed" &&
      !room.queue.some(entry => entry.team === player.team)) {
    room.queue.push({...player, token, attempt: room.nextAttempt++, used: false});
    if (room.phase === "open") startNext(room);
    room.version++;
  }
  return send(res, 200, state(room, token));
}

const server = http.createServer(async (req, res) => {
  const url = (req.url || "/").split("?")[0];
  if (req.method === "GET" && url === "/api/ping") {
    return send(res, 200, {ok: true});
  }
  const file = files.get(url);
  if (req.method === "GET" && file) {
    res.writeHead(200, {"Content-Type": file.mime, "Cache-Control": "no-cache"});
    return res.end(file.bytes);
  }
  try {
    if (req.method === "POST" && url === "/api/rooms") {
      const config = settings(await readBody(req));
      if (!config) return send(res, 400, {error: "Check the room settings."});
      if (rooms.size >= 100) return send(res, 503, {error: "Room capacity reached. Try again later."});
      let code;
      do {
        code = Array.from({length: 4}, () => codeAlphabet[randomInt(codeAlphabet.length)]).join("");
      } while (rooms.has(code));
      const host = randomBytes(24).toString("hex");
      const room = {...config, code, host, players: new Map(), nextIndividual: 0, nextAttempt: 1,
        floorTime: new Set(), floorTimeUsed: null, round: 0, version: 0, phase: "closed", queue: [], active: null, deadline: 0, result: "", lastSeen: Date.now()};
      rooms.set(code, room);
      return send(res, 201, {...state(room, host), token: host});
    }

    const match = /^\/api\/rooms\/([A-Z0-9]{4})(?:\/(join|action))?$/.exec(url);
    const room = match && rooms.get(match[1]);
    if (!room) return send(res, 404, {error: "Room not found."});
    const token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
    const member = token && (token === room.host || room.players.has(token));
    if (req.method === "GET" && !match[2] && !token) {
      return send(res, 200, {code: room.code, mode: room.mode, teams: room.teams});
    }

    const body = req.method === "POST" ? await readBody(req) : null;
    if (!rooms.has(room.code) || rooms.get(room.code) !== room) return send(res, 404, {error: "Room not found."});
    if (room.active && Date.now() >= room.deadline) startNext(room);
    if (req.method === "GET" && !match[2] && member) {
      if (token === room.host) room.lastSeen = Date.now();
      return send(res, 200, state(room, token));
    }
    if (body && match[2] === "join") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const team = body.team;
      if (!name || name.length > 30 || (room.mode === "teams" && (!Number.isInteger(team) || !room.teams[team]))) {
        return send(res, 400, {error: "Enter your name and choose a valid team."});
      }
      if (room.players.size >= 60) return send(res, 409, {error: "This room is full."});
      const key = randomBytes(24).toString("hex");
      room.players.set(key, {name, team: room.mode === "individual" ? room.nextIndividual++ : team});
      room.version++;
      return send(res, 201, {...state(room, key), token: key});
    }
    if (body && match[2] === "action" && member && (token === room.host || room.players.has(token))) {
      return action(res, room, token, body);
    }
    return send(res, 403, {error: "Join the room first."});
  } catch {
    if (!res.headersSent) send(res, 400, {error: "Invalid request."});
  }
});
setInterval(() => {
  for (const [code, room] of rooms) {
    if (Date.now() - room.lastSeen > idleLimit) rooms.delete(code);
    else if (room.active && Date.now() >= room.deadline) startNext(room);
  }
}, 250).unref();

if (require.main === module) server.listen(Number(process.env.PORT) || 3000, "0.0.0.0");
module.exports = server;
