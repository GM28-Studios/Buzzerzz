"use strict";
const http = require("node:http");
const {randomBytes, randomInt} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const questions = [
  {
    "id": "1-1",
    "category": "How bills are introduced",
    "prompt": "A New Jersey student group proposes a school bus safety law. Who can formally introduce their idea as a federal bill?",
    "answer": "A member of Congress. A representative can introduce it in the House or a senator can introduce it in the Senate, subject to rules about where certain bills must start.",
    "points": 100
  },
  {
    "id": "1-2",
    "category": "How bills are introduced",
    "prompt": "The President asks Congress to create a new program. Does that request itself introduce a bill?",
    "answer": "No. A member of Congress must formally introduce the proposal, even if it was drafted or requested by the administration.",
    "points": 100
  },
  {
    "id": "1-3",
    "category": "How bills are introduced",
    "prompt": "A representative has a signed bill ready to introduce while the House is in session. What is the House submission box called?",
    "answer": "The hopper.",
    "points": 100
  },
  {
    "id": "1-4",
    "category": "How bills are introduced",
    "prompt": "A proposal is introduced by a U.S. senator. What prefix would its bill number ordinarily have?",
    "answer": "S. House bills use H.R.",
    "points": 200
  },
  {
    "id": "1-5",
    "category": "How bills are introduced",
    "prompt": "Which chamber must originate a bill for raising revenue, and what can the other chamber do?",
    "answer": "The House must originate revenue bills. The Senate may propose or agree to amendments.",
    "points": 200
  },
  {
    "id": "1-6",
    "category": "How bills are introduced",
    "prompt": "Rep. Moderate introduces a bill and another member formally adds their name in support. What are their two roles?",
    "answer": "Rep. Moderate is the sponsor. The other member is a cosponsor.",
    "points": 300
  },
  {
    "id": "1-7",
    "category": "How bills are introduced",
    "prompt": "Name three possible sources of a bill idea before a member introduces it.",
    "answer": "Any three reasonable examples, such as constituents, members of Congress, the President or an agency, and advocacy groups.",
    "points": 300
  },
  {
    "id": "2-1",
    "category": "Paths through Congress",
    "prompt": "Put these steps in order for a typical House-first bill: Senate passage, introduction, presidential action, House committee review, House passage.",
    "answer": "Introduction → House committee review → House passage → Senate passage → presidential action, assuming both chambers pass identical text.",
    "points": 100
  },
  {
    "id": "2-2",
    "category": "Paths through Congress",
    "prompt": "A bill starts in the Senate and passes there. What must happen in the House before it can be sent to the President?",
    "answer": "The House must pass the same text as the Senate. If the House changes it, both chambers must agree on the final text.",
    "points": 100
  },
  {
    "id": "2-3",
    "category": "Paths through Congress",
    "prompt": "A House bill reaches the floor under a special rule. What can the rule set?",
    "answer": "Debate time, which amendments can be offered, and other terms for floor consideration.",
    "points": 100
  },
  {
    "id": "2-4",
    "category": "Paths through Congress",
    "prompt": "No senator objects to a request to pass a bill. What procedure can the Senate use to act without a contested vote?",
    "answer": "Unanimous consent.",
    "points": 200
  },
  {
    "id": "2-5",
    "category": "Paths through Congress",
    "prompt": "The Senate passes a House bill with one amendment. Give a way Congress could resolve the difference without a conference committee.",
    "answer": "One chamber could agree to the other chamber’s version, or they could exchange amendments until both agree on identical text.",
    "points": 200
  },
  {
    "id": "2-6",
    "category": "Paths through Congress",
    "prompt": "What temporary group can negotiate a compromise between competing House and Senate versions? What must happen afterward?",
    "answer": "A conference committee. Both chambers must approve the same compromise before it goes to the President.",
    "points": 300
  },
  {
    "id": "2-7",
    "category": "Paths through Congress",
    "prompt": "What is the final official version called after both chambers have passed identical text and it is prepared for the President?",
    "answer": "The enrolled bill.",
    "points": 300
  },
  {
    "id": "2-8",
    "category": "Paths through Congress",
    "prompt": "What is a filibuster in the Senate, and what procedure can limit debate?",
    "answer": "A filibuster is an effort to delay or block action through extended debate or other procedures. Cloture can limit debate; for most legislation it requires three-fifths of senators duly chosen and sworn.",
    "points": 300
  },
  {
    "id": "2-9",
    "category": "Paths through Congress",
    "prompt": "After debate and amendments, what vote normally allows a bill to pass one chamber when a quorum is present?",
    "answer": "A simple majority of members voting, unless a special rule or constitutional requirement calls for a different threshold.",
    "points": 100
  },
  {
    "id": "3-1",
    "category": "How bills end",
    "prompt": "Both chambers pass the same bill and the President signs it. What is the outcome?",
    "answer": "It becomes law. A provision can set a later effective date.",
    "points": 100
  },
  {
    "id": "3-2",
    "category": "How bills end",
    "prompt": "The President returns a bill with objections. What can Congress do to enact it anyway?",
    "answer": "Override the veto with a two-thirds vote in each chamber.",
    "points": 100
  },
  {
    "id": "3-3",
    "category": "How bills end",
    "prompt": "The House votes to override a veto, but the Senate falls short of two-thirds. What happens to the bill?",
    "answer": "The veto stands. The bill does not become law.",
    "points": 100
  },
  {
    "id": "3-4",
    "category": "How bills end",
    "prompt": "Ten days excluding Sundays pass after presentment. The President does nothing and Congress can still receive a returned bill. What happens?",
    "answer": "The bill becomes law without the President’s signature.",
    "points": 200
  },
  {
    "id": "3-5",
    "category": "How bills end",
    "prompt": "The President does not sign a bill and Congress adjourns in a way that prevents its return within the ten-day review period. What happens?",
    "answer": "The bill does not become law. This is a pocket veto.",
    "points": 200
  },
  {
    "id": "3-6",
    "category": "How bills end",
    "prompt": "A committee never advances a bill before the end of that Congress. Can it automatically continue in the next Congress?",
    "answer": "No. It would need to be reintroduced in the new Congress.",
    "points": 300
  },
  {
    "id": "3-7",
    "category": "How bills end",
    "prompt": "The House passes a bill. The Senate votes against it and both chambers never agree on a version. Is it sent to the President?",
    "answer": "No. Both chambers must agree to identical text before presentment.",
    "points": 300
  },
  {
    "id": "3-8",
    "category": "How bills end",
    "prompt": "Congress passes a bill and the President signs it. Does the Supreme Court have to approve the bill before it becomes law?",
    "answer": "No. Courts do not approve bills as part of enactment. In a proper case, a court can later consider whether an enacted law violates the Constitution.",
    "points": 100
  },
  {
    "id": "3-9",
    "category": "How bills end",
    "prompt": "A federal law is challenged in court because it may violate the Constitution. What power allows the court to decide whether the law is constitutional?",
    "answer": "Judicial review. Federal courts can determine whether a law is consistent with the Constitution when deciding a case.",
    "points": 200
  },
  {
    "id": "3-10",
    "category": "How bills end",
    "prompt": "A court finds a provision of an enacted law unconstitutional. How could Congress respond using the lawmaking process?",
    "answer": "Congress could introduce a revised bill that addresses the constitutional problem, pass the same text in both chambers, and send it to the President. It cannot simply override a constitutional court ruling with an ordinary vote.",
    "points": 300
  },
  {
    "id": "3-11",
    "category": "How bills end",
    "prompt": "After Congress enacts a law requiring new school safety standards, who carries it out under the terms of the law?",
    "answer": "The executive branch, typically the agency assigned by the law. Courts may resolve disputes about the law; Congress can amend it through further legislation.",
    "points": 200
  },
  {
    "id": "4-1",
    "category": "Committees and chamber leaders",
    "prompt": "Why might a newly introduced transportation bill be referred to a transportation committee?",
    "answer": "Committees specialize by subject. This one has jurisdiction over transportation and can examine the proposal in detail.",
    "points": 100
  },
  {
    "id": "4-2",
    "category": "Committees and chamber leaders",
    "prompt": "What is the difference between a committee hearing and a markup?",
    "answer": "At a hearing, members gather information and hear testimony. At a markup, members consider changes and may vote on whether to advance the bill.",
    "points": 100
  },
  {
    "id": "4-3",
    "category": "Committees and chamber leaders",
    "prompt": "What can a committee chair do to shape a bill’s progress?",
    "answer": "Schedule hearings or markups and lead committee consideration. Accept another accurate example of directing committee work.",
    "points": 100
  },
  {
    "id": "4-4",
    "category": "Committees and chamber leaders",
    "prompt": "Who is the presiding officer of the House and helps refer bills to the appropriate committee?",
    "answer": "The Speaker of the House, with assistance from the House Parliamentarian on referrals.",
    "points": 200
  },
  {
    "id": "4-5",
    "category": "Committees and chamber leaders",
    "prompt": "What does the House Rules Committee do when it proposes a special rule for a bill?",
    "answer": "It proposes the terms of House floor consideration, such as debate time and which amendments can be offered.",
    "points": 200
  },
  {
    "id": "4-6",
    "category": "Committees and chamber leaders",
    "prompt": "Which Senate leader schedules floor business and can call up bills for consideration?",
    "answer": "The Senate majority leader.",
    "points": 300
  },
  {
    "id": "4-7",
    "category": "Committees and chamber leaders",
    "prompt": "How can the Senate minority leader affect how a bill is handled on the floor?",
    "answer": "By negotiating with the majority leader over issues such as debate time, amendments, and voting arrangements.",
    "points": 300
  },
  {
    "id": "4-8",
    "category": "Committees and chamber leaders",
    "prompt": "What is a markup, and who conducts it?",
    "answer": "A committee or subcommittee considers, debates, and may amend the text of a bill before deciding whether to advance it.",
    "points": 200
  },
  {
    "id": "4-9",
    "category": "Committees and chamber leaders",
    "prompt": "What type of permanent congressional committee typically studies bills on particular subjects, such as agriculture or transportation?",
    "answer": "A standing committee.",
    "points": 100
  },
  {
    "id": "5-1",
    "category": "Parts of a bill",
    "prompt": "What do the number and prefix H.R. 101 tell you?",
    "answer": "H.R. identifies a House bill. 101 identifies that bill within its Congress.",
    "points": 100
  },
  {
    "id": "5-2",
    "category": "Parts of a bill",
    "prompt": "Section 1 says the measure may be cited as the School Bus Safety Act. What part is this?",
    "answer": "The short title.",
    "points": 100
  },
  {
    "id": "5-3",
    "category": "Parts of a bill",
    "prompt": "What is the formal opening of a federal bill called?",
    "answer": "The enacting clause.",
    "points": 100
  },
  {
    "id": "5-4",
    "category": "Parts of a bill",
    "prompt": "A provision explains that an eligible school includes public and charter schools. Which part of a bill is doing that work?",
    "answer": "A definitions provision.",
    "points": 200
  },
  {
    "id": "5-5",
    "category": "Parts of a bill",
    "prompt": "A provision says the Secretary shall issue safety standards. Is it giving an option or imposing a requirement?",
    "answer": "Imposing a requirement. Shall signals a duty in this example.",
    "points": 200
  },
  {
    "id": "5-6",
    "category": "Parts of a bill",
    "prompt": "A provision says the new standards take effect one year after enactment. What kind of provision is that?",
    "answer": "An effective-date provision.",
    "points": 300
  },
  {
    "id": "5-7",
    "category": "Parts of a bill",
    "prompt": "One section directs an agency to create a program and another authorizes Congress to appropriate $5 million. Has the bill necessarily provided the money?",
    "answer": "No. An authorization permits an appropriation. Actual funding generally requires an appropriation.",
    "points": 300
  }
];
const TARGET=1500, TEAM_SIZE=4;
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
  const {mode = "teams", seconds = 15} = body;
  const names = Array.isArray(body.names) ? body.names : ["Legislative", "Executive", "Judicial"];
  if (!["teams", "individual"].includes(mode) || !Number.isInteger(seconds) || seconds < 5 || seconds > 120) return;
  if (mode === "teams" && (names.length < 2 || names.length > 6 ||
    names.some(name => typeof name !== "string" || !name.trim() || name.length > 30) ||
    new Set(names.map(name => name.trim().toLowerCase())).size !== names.length)) return;
  return {mode, seconds, teams: mode === "teams" ? names.map(name => ({name: name.trim()})) : []};
}

function contestants(room) {
  if (room.mode === "teams") return room.teams.map((t,i) => ({id:i,name:t.name,count:[...room.players.values()].filter(p=>p.team===i).length,score:room.scores.get(i)||0,hasDrop:room.perkDrops.has(i)}));
  return [...room.roster].map(([id,name])=>({id,name,count:[...room.players.values()].some(p=>p.team===id)?1:0,score:room.scores.get(id)||0,hasDrop:room.perkDrops.has(id)}));
}
function reset(room) {
  room.scores.clear(); room.perkDrops.clear(); room.usedQuestions.clear();
  if(room.mode==="individual") room.roster=new Map([...room.players.values()].map(p=>[p.team,p.name]));
  room.winner=null; room.question=null; room.perkNotice=""; room.result="";
  room.queue=[]; room.round++; close(room);
}
function advance(room) {
  if (room.active?.secondChance) {
    room.active.secondChance=false;
    room.active.attempt=room.nextAttempt++;
    room.deadline=Date.now()+5000;
    room.perkNotice=room.active.name+" has five seconds for a second try.";
    room.version++;
  } else startNext(room);
}
function startNext(room) {
  room.active = room.queue.find(entry => !entry.used) || null;
  room.phase = room.active ? "answer" : "open";
  room.deadline = room.active ? Date.now() + room.seconds * 1000 : 0;
  if (room.active) room.active.used = true;
  else {
    const eligible = new Set([...room.players.values()].map(p=>p.team));
    if (eligible.size && [...eligible].every(id=>room.queue.some(e=>e.team===id))) {
      room.result="No correct answer. Select the next question.";
      close(room);
    }
  }
  room.version++;
}

function close(room) {
  room.active = null;
  room.phase = "closed";
  room.deadline = 0;
  room.version++;
}

function perkOptions(room, player) {
  if (!player || !room.perkDrops.has(player.team) || !room.active) return [];
  if (room.active.team === player.team) return ["floorTime", "secondChance"];
  const waiting = room.queue.filter(entry => !entry.used);
  const index = waiting.findIndex(entry => entry.team === player.team);
  return index > 0 ? ["fastTrack"] : [];
}

function state(room, token) {
  const {code, mode, seconds, teams, phase, round, deadline, result, version} = room;
  const queue = room.queue.map(({name, team, attempt, used}) => ({name, team, attempt, used}));
  const active = room.active ? {name: room.active.name, attempt: room.active.attempt} : null;
  const host=token===room.host;
  const me = room.players.get(token);
  return {now: Date.now(), state: {code, mode, seconds, teams, phase, round, deadline, result, version,
    queue, active, answer: active?.attempt, me, hasDrop: Boolean(me && room.perkDrops.has(me.team)),
    perkOptions: perkOptions(room, me), perkNotice: room.perkNotice,
    scores: contestants(room), winner: room.winner, target: TARGET, teamSize: TEAM_SIZE,
    question: room.question ? {id:room.question.id, category:room.question.category, points:room.question.points} : null,
    ...(host ? {questions, usedQuestions:[...room.usedQuestions]} : {})}};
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
  if (["settings", "open", "close", "correct", "wrong", "end", "restart"].includes(type) && !host) {
    return send(res, 403, {error: "Only the host can do that."});
  }
  if (type === "end") {
    rooms.delete(room.code);
    return send(res, 200, {ended: true});
  }
  if (type === "restart" && host) {
    reset(room);
    return send(res,200,state(room,token));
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
    if (updated.mode==="teams" && room.players.size>updated.teams.length*TEAM_SIZE)
      return send(res,409,{error:"Too many players for those teams."});
    const previousMode = room.mode;
    Object.assign(room, updated);
    Array.from(room.players.values()).forEach((entry, index) => {
      if (room.mode === "individual") { entry.team = room.nextIndividual++; room.roster.set(entry.team,entry.name); }
      else if(previousMode!=="teams") entry.team=index%room.teams.length;
      else if (entry.team>=room.teams.length ||
        [...room.players.values()].filter(p=>p!==entry&&p.team===entry.team).length>=TEAM_SIZE) {
        entry.team=room.teams.findIndex((_,i)=>[...room.players.values()].filter(p=>p!==entry&&p.team===i).length<TEAM_SIZE);
      }
    });
    room.version++;
  } else if (type === "open" && round === room.round && room.phase === "closed" && !room.winner) {
    const question = questions.find(q=>q.id===body.questionId);
    if (!question || room.usedQuestions.has(question.id)) return send(res,400,{error:"Choose an unused question."});
    room.question=question;
    room.usedQuestions.add(question.id);
    room.round++;
    room.result = "";
    room.perkNotice = "";
    room.queue = [];
    room.phase = "open";
    room.version++;
  } else if (type === "close" && round === room.round && room.phase !== "closed") {
    close(room);
  } else if ((type === "correct" || type === "wrong") && round === room.round && room.active?.attempt === answer && room.active) {
    if (type === "wrong") {
      advance(room);
    } else {
      const team = room.active.team;
      const points=room.question.points;
      const score=(room.scores.get(team)||0)+points;
      room.scores.set(team,score);
      const earned = !room.perkDrops.has(team);
      room.perkDrops.add(team);
      room.result = room.active.name + " answered correctly: +" + points + " points" + (earned ? " and a perk drop!" : "!");
      if (score>=TARGET) room.winner={id:team,name:room.mode==="teams"?room.teams[team].name:room.active.name,score};
      close(room);
    }
  } else if (round === room.round && room.active?.attempt === answer && perkOptions(room, player).includes(type)) {
    room.perkDrops.delete(player.team);
    if (type === "floorTime") {
      room.deadline += 5000;
      room.perkNotice = player.name + " used Floor Time for five extra seconds.";
    } else if (type === "secondChance") {
      room.active.secondChance = true;
      room.perkNotice = player.name + " armed Second Chance for this answer.";
    } else {
      const entry = room.queue.findIndex(item => !item.used && item.team === player.team);
      const [moved] = room.queue.splice(entry, 1);
      room.queue.splice(room.queue.findIndex(item => !item.used), 0, moved);
      room.perkNotice = player.name + " used Fast Track to move to the front of the waiting queue.";
    }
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
        scores:new Map(), roster:new Map(), usedQuestions:new Set(), question:null, winner:null, perkDrops: new Set(), perkNotice: "", round: 0, version: 0, phase: "closed", queue: [], active: null, deadline: 0, result: "", lastSeen: Date.now()};
      rooms.set(code, room);
      return send(res, 201, {...state(room, host), token: host});
    }

    const match = /^\/api\/rooms\/([A-Z0-9]{4})(?:\/(join|action))?$/.exec(url);
    const room = match && rooms.get(match[1]);
    if (!room) return send(res, 404, {error: "Room not found."});
    const token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
    const member = token && (token === room.host || room.players.has(token));
    if (req.method === "GET" && !match[2] && !token) {
      return send(res, 200, {code: room.code, mode: room.mode, teams: room.teams.map((t,i)=>({...t,count:contestants(room)[i].count,capacity:TEAM_SIZE}))});
    }

    const body = req.method === "POST" ? await readBody(req) : null;
    if (!rooms.has(room.code) || rooms.get(room.code) !== room) return send(res, 404, {error: "Room not found."});
    if (room.active && Date.now() >= room.deadline) advance(room);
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
      if (room.winner) return send(res,409,{error:"This game has ended. Ask the host to restart."});
      if (room.mode==="teams" && [...room.players.values()].filter(p=>p.team===team).length>=TEAM_SIZE)
        return send(res,409,{error:"That team is full. Choose another team."});
      if (room.players.size >= 60) return send(res, 409, {error: "This room is full."});
      const key = randomBytes(24).toString("hex");
      const id=room.mode==="individual"?room.nextIndividual++:team;
      room.players.set(key,{name,team:id});
      if(room.mode==="individual") room.roster.set(id,name);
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
    else if (room.active && Date.now() >= room.deadline) advance(room);
  }
}, 250).unref();

if (require.main === module) server.listen(Number(process.env.PORT) || 3000, "0.0.0.0");
module.exports = server;
