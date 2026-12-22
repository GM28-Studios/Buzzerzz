"use strict";
const test=require("node:test"), assert=require("node:assert/strict");
const server=require("../server");
test("independent HTTP clients: defaults, team limits, score, perks, timeout and victory",async t=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 t.after(()=>new Promise(r=>server.close(r)));
 const base="http://127.0.0.1:"+server.address().port;
 async function request(path,body,token,status=200){
  const response=await fetch(base+"/api/"+path,{method:body?"POST":"GET",headers:{...(body?{"Content-Type":"application/json"}:{}),...(token?{Authorization:"Bearer "+token}:{})},body:body?JSON.stringify(body):undefined});
  const data=await response.json(); assert.equal(response.status,status,JSON.stringify(data)); return data;
 }
 const created=await request("rooms",{},null,201), host=created.token, room="rooms/"+created.state.code;
 assert.equal(created.state.teams.length,3); assert.equal(created.state.seconds,15); assert.equal(created.state.target,1500);
 assert.equal(new Set(created.state.questions.map(q=>q.category)).size,5);
 assert.ok(created.state.questions.length>=25);
 const players=[];
 for(let i=0;i<12;i++)players.push((await request(room+"/join",{name:"Student "+i,team:Math.floor(i/4)},null,201)).token);
 await request(room+"/join",{name:"Overflow",team:0},null,409);
 const [a,b,c]=[players[0],players[4],players[8]];
 const get=async(token=host)=>(await request(room,null,token)).state;
 async function action(token,type,extra={},status=200){
  const st=await get(token);return (await request(room+"/action",{type,round:st.round,answer:st.answer,...extra},token,status)).state;
 }
 assert.equal((await get(a)).questions,undefined);
 await action(a,"open",{},403);
 const bank=created.state.questions; let q=0;
 const open=async()=>action(host,"open",{questionId:bank[q++].id});
 await open();await action(a,"buzz"); await action(players[1],"buzz");
 assert.equal((await get()).queue.length,1);
 await action(b,"buzz"); await action(c,"buzz");
 await action(host,"wrong");assert.equal((await get()).active.name,"Student 4");
 await action(host,"correct"); assert.equal((await get()).scores[1].score,bank[0].points);
 assert.equal((await get(b)).hasDrop,true);
 await open();await action(c,"buzz");await action(host,"correct");assert.equal((await get(c)).hasDrop,true);
 await open();await action(a,"buzz");await action(b,"buzz");await action(c,"buzz");
 await action(c,"fastTrack"); assert.equal((await get(c)).hasDrop,false);
 await action(host,"wrong"); assert.equal((await get()).active.name,"Student 8");
 await action(host,"wrong");assert.equal((await get()).active.name,"Student 4");
 const before=(await get()).deadline;
 await action(b,"floorTime");assert.equal((await get()).deadline,before+5000);
 assert.equal((await get(b)).hasDrop,false);
 await action(host,"correct");
 await open();await action(b,"buzz");await action(b,"secondChance");
 const old=(await get()).answer;await action(host,"wrong");
 const retry=await get();assert.notEqual(retry.answer,old);assert.equal(retry.active.name,"Student 4");
 await request(room+"/action",{type:"correct",round:retry.round,answer:old},host);
 assert.equal((await get()).answer,retry.answer);
 await action(host,"wrong");assert.equal((await get()).active,null);
 await action(c,"buzz");await action(host,"correct");
 while(!(await get()).winner){await open();await action(a,"buzz");await action(host,"correct");}
 const won=await get();assert.ok(won.winner.score>=1500);assert.equal(won.winner.id,0);
 assert.equal((await get(b)).winner.name,won.winner.name);
 await action(host,"open",{questionId:bank[q].id});assert.equal((await get()).round,won.round);
 await action(host,"restart");assert.equal((await get()).winner,null);assert.equal((await get()).scores[0].score,0);assert.equal((await get()).scores[0].count,4);
 // A second room uses independent clients and a five-second timer for the timeout regression.
 const second=await request("rooms",{mode:"teams",seconds:5,names:["A","B"]},null,201);
 const room2="rooms/"+second.state.code,h2=second.token;
 const p2=(await request(room2+"/join",{name:"A",team:0},null,201)).token;
 const p3=(await request(room2+"/join",{name:"B",team:1},null,201)).token;
 await request(room2+"/action",{type:"open",round:0,questionId:bank[0].id},h2);
 await request(room2+"/action",{type:"buzz",round:1},p2);
 await request(room2+"/action",{type:"buzz",round:1},p3);
 await new Promise(r=>setTimeout(r,5300));
 assert.equal((await request(room2,null,h2)).state.active.name,"B");
 await request(room2+"/action",{type:"end"},h2);
 await request(room2,null,p2,404);
 await action(host,"end"); await request(room,null,a,404);
});
