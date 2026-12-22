"use strict";

const byId = id => document.getElementById(id);
const roomCode = (new URLSearchParams(location.search).get("room") || "").trim().toUpperCase();
let state, session, cachedRoom;
let isHost = false;
let busy = false;
let lookupVersion = 0;
let clockOffset = 0;

// Wake up Render server immediately when page opens
fetch("/api/ping").catch(() => {});

async function api(path, body, token) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch("/api/" + path, {
    headers, method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), {status: response.status});
  return data;
}

function apply(data) {
  if (state && state.version > data.state.version) return;
  state = data.state;
  clockOffset = data.now - Date.now();
  byId("connection").textContent = "";
  render();
}

function connect(data, host) {
  session = {code: data.state.code, token: data.token};
  isHost = host;
  try {
    sessionStorage.setItem("oith_session", JSON.stringify({code: session.code, token: session.token, isHost}));
  } catch {}
  if (host) {
    byId("hostSubmit").textContent = "Save settings";
    byId("roomSettings").append(byId("create"));
  }
  apply(data);
  poll(session);
}

async function poll(current) {
  try {
    const data = await api("rooms/" + current.code, undefined, current.token);
    if (session === current) apply(data);
  } catch (error) {
    if (session !== current) return;
    if (error.status === 404) return returnToSetup("The room ended.");
    byId("connection").textContent = "Connection interrupted. Reconnecting…";
  }
  if (session === current) setTimeout(() => poll(current), 250);
}

async function action(type, extra = {}) {
  const current = session;
  if (!current || busy) return;
  busy = true;
  try {
    const data = await api("rooms/" + current.code + "/action", {
      type, round: state.round, answer: state.answer, ...extra
    }, current.token);
    if (session !== current) return;
    if (data.ended) returnToSetup(type === "end" ? "Game ended." : "You left the game.");
    else apply(data);
  } catch (error) {
    if (session !== current) return;
    if (error.status === 404) returnToSetup("The room ended.");
    else byId("connection").textContent = error.status ? error.message : "Could not reach the server. Try again.";
  } finally {
    busy = false;
  }
}

function returnToSetup(message) {
  session = null;
  state = null;
  cachedRoom = null;
  isHost = false;
  try { sessionStorage.removeItem("oith_session"); } catch {}
  for (const id of ["codeDialog", "exitDialog"]) {
    if (byId(id).open) byId(id).close();
  }
  byId("hostSetup").append(byId("create"));
  byId("hostSubmit").textContent = "Host";
  byId("hostError").textContent = "";
  byId("roomSettings").open = false;
  byId("game").hidden = true;
  byId("setup").hidden = false;
  byId("code").value = "";
  findRoom();
  byId("error").textContent = message;
  byId(roomCode ? "code" : "mode").focus();
}

const perks = [
  ["floorTime", "Floor Time", "Add five seconds to your current answer."],
  ["secondChance", "Second Chance", "Arm before grading. If the host marks your answer wrong, you get five seconds to try again."],
  ["fastTrack", "Fast Track", "While waiting behind another team or player, move to the front of the waiting queue."]
];
const dropPanel = document.createElement("details");
dropPanel.open = true;
dropPanel.hidden = true;
const dropSummary = document.createElement("summary");
dropSummary.textContent = "✦ Perk drop · 1 available";
const dropHelp = document.createElement("p");
dropHelp.className = "muted";
dropHelp.textContent = "Pick one perk when it becomes available.";
const dropActions = document.createElement("div");
dropActions.className = "actions";
const perkButtons = perks.map(([id, name, description]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = name;
  button.title = description;
  button.onclick = () => action(id);
  dropActions.append(button);
  return [id, button];
});
const dropGuide = document.createElement("ul");
for (const [, name, description] of perks) {
  const item = document.createElement("li");
  item.textContent = name + " — " + description;
  dropGuide.append(item);
}
dropPanel.append(dropSummary, dropHelp, dropActions, dropGuide);
byId("buzz").after(dropPanel);
const perkNotice = document.createElement("p");
perkNotice.className = "muted";
perkNotice.setAttribute("role", "status");
perkNotice.hidden = true;
byId("status").after(perkNotice);

function render() {
  byId("setup").hidden = true;
  byId("game").hidden = false;
  byId("hostControls").hidden = !isHost;
  byId("roomSettings").hidden = state.round > 0;
  byId("buzz").hidden = isHost;
  byId("room").textContent = isHost ? "Host room" : "Room " + state.code;
  byId("roomCodeButton").hidden = !isHost;
  byId("roomCodeButton").textContent = "Room code " + state.code;
  byId("exit").textContent = isHost ? "Exit host" : "Leave game";
  const me = state.me;
  byId("identity").textContent = isHost ? "Host" : me ? (state.mode === "individual" ? me.name : me.name + " · " + state.teams[me.team].name) : "Joining room…";
  const messages = {
    closed: state.result || "Buzzers closed", open: "Buzzers open",
    answer: state.active ? state.active.name + " is answering" : ""
  };
  byId("status").textContent = messages[state.phase];
  dropPanel.hidden = isHost || !state.hasDrop;
  const available = state.perkOptions || [];
  for (const [id, button] of perkButtons) button.disabled = !available.includes(id);
  const notice = state.perkNotice || "";
  if (perkNotice.textContent !== notice) perkNotice.textContent = notice;
  perkNotice.hidden = !notice;
  const acceptingBuzzes = ["open", "answer"].includes(state.phase);
  byId("open").textContent = acceptingBuzzes ? "Close buzzers" : "Open buzzers";
  byId("open").setAttribute("aria-pressed", String(acceptingBuzzes));
  byId("open").disabled = !acceptingBuzzes && state.phase !== "closed";
  byId("correct").disabled = byId("wrong").disabled = state.phase !== "answer";
  byId("buzz").disabled = !me || !["open", "answer"].includes(state.phase) ||
    state.queue.some(entry => entry.team === me.team);
  byId("queue").replaceChildren(...state.queue.map(entry => {
    const item = document.createElement("li");
    item.textContent = entry.name + (state.mode === "individual" ? "" : " · " + state.teams[entry.team].name) +
      (state.active?.attempt === entry.attempt ? " (answering)" : entry.used ? " (attempted)" : " (waiting)");
    return item;
  }));
  updateClock();
}

function updateClock() {
  if (!state) return;
  const remaining = Math.max(0, state.deadline - Date.now() - clockOffset);
  byId("timer").textContent = state.phase === "answer" ? (remaining / 1000).toFixed(1) + " s" : "";
}

async function findRoom() {
  const input = byId("code");
  const code = input.value.replace(/\s+/g, "").toUpperCase();
  if (input.value !== code) input.value = code;

  if (cachedRoom && cachedRoom.code === code) return cachedRoom;
  cachedRoom = null;

  const version = ++lookupVersion;
  let room;
  let message = "";
  if (/^[A-Z0-9]{4}$/.test(code)) {
    byId("error").textContent = "Checking room…";
    try {
      room = await api("rooms/" + code);
      cachedRoom = room;
    } catch (error) {
      message = error.status === 404 ? "Room not found." : "Could not reach the server.";
    }
  } else if (code.length === 4) {
    message = "Use four letters or numbers.";
  }
  if (version !== lookupVersion || session) return room;
  const team = byId("team");
  const selected = team.value;
  team.replaceChildren(...(room?.teams || []).map((entry, index) => new Option(entry.name, index)));
  if (selected && room?.teams[Number(selected)]) team.value = selected;
  const chooseTeam = Boolean(room && room.mode === "teams");
  byId("teamField").hidden = !chooseTeam;
  team.disabled = !chooseTeam;
  byId("error").textContent = message;
  return room;
}

const teamNames = Array(6).fill("");
function showTeamNames() {
  const fields = teamNames.slice(0, Number(byId("teamCount").value)).map((name, index) => {
    const label = document.createElement("label");
    label.textContent = "Team " + (index + 1);
    const input = document.createElement("input");
    input.value = name;
    input.maxLength = 30;
    input.oninput = () => { teamNames[index] = input.value; };
    label.append(input);
    return label;
  });
  byId("teamNames").replaceChildren(...fields);
}

function showModeSettings() {
  const individual = byId("mode").value === "individual";
  byId("countField").hidden = individual;
  byId("customNames").hidden = individual;
}

byId("mode").onchange = showModeSettings;
byId("teamCount").onchange = showTeamNames;
showTeamNames();
showModeSettings();

byId("create").onsubmit = async event => {
  event.preventDefault();
  const mode = byId("mode").value;
  const seconds = Number(byId("seconds").value);
  const names = mode === "teams" ? teamNames.slice(0, Number(byId("teamCount").value))
    .map((name, index) => name.trim() || "Team " + (index + 1)) : [];
  if (new Set(names.map(name => name.toLowerCase())).size !== names.length) {
    byId("hostError").textContent = "Use a different name for each team.";
    return;
  }
  byId("hostError").textContent = "";
  const settings = {mode, seconds, names};
  if (isHost) {
    await action("settings", settings);
    return;
  }
  if (busy) return;
  busy = true;
  byId("hostSubmit").disabled = true;
  try {
    connect(await api("rooms", settings), true);
  } catch (error) {
    byId("hostError").textContent = error.message || "Could not create room.";
  } finally {
    busy = false;
    byId("hostSubmit").disabled = false;
  }
};

byId("code").oninput = findRoom;

byId("join").onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  try {
    const room = await findRoom();
    const name = byId("name").value.trim();
    if (!room || !name) {
      if (!byId("error").textContent) byId("error").textContent = "Enter the room code and your name.";
      return;
    }
    const team = Number(byId("team").value);
    connect(await api("rooms/" + room.code + "/join", {name, team}), false);
  } catch (error) {
    byId("error").textContent = error.message;
  } finally {
    busy = false;
  }
};

byId("open").onclick = () => action(state.phase === "closed" ? "open" : "close");
byId("roomCodeButton").onclick = () => {
  byId("largeCode").textContent = state.code;
  byId("codeDialog").showModal();
};
byId("exit").onclick = () => {
  if (isHost) byId("exitDialog").showModal();
  else action("leave");
};
byId("confirmExit").onclick = () => {
  byId("exitDialog").close();
  action("end");
};
byId("correct").onclick = () => action("correct");
byId("wrong").onclick = () => action("wrong");
byId("buzz").onclick = () => action("buzz");
byId("playerWindow").onclick = () => {
  const url = new URL(location.href);
  url.searchParams.set("room", state.code);
  if (navigator.clipboard) navigator.clipboard.writeText(url.toString()).catch(() => {});
  window.open(url, "_blank", "noopener");
};

// Restore session on accidental refresh, or prefill room code from URL
(async () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem("oith_session") || "null");
    if (saved && saved.code && saved.token) {
      const data = await api("rooms/" + saved.code, undefined, saved.token);
      connect({...data, token: saved.token}, Boolean(saved.isHost));
      return;
    }
  } catch {
    try { sessionStorage.removeItem("oith_session"); } catch {}
  }
  if (roomCode) {
    byId("hostSetup").hidden = true;
    byId("code").value = roomCode;
    findRoom();
  }
})();
setInterval(updateClock, 100);
