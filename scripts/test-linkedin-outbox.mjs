import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";

const source=fs.readFileSync("extensions/linkedin-capture/background.js","utf8");
const ENDPOINT="https://br-delicate-glade-b46j1hyc-linkedin.compute.c-6.us-east-2.aws.neon.tech/";
const payload=id=>({request_id:String(id),person:{full_name:"Pessoa QA"},company:{company_name:"Empresa QA"}});
function harness(){
 const local=new Map(),session=new Map();let request=async()=>({ok:true,status:201,json:async()=>({ok:true})}),calls=0;
 const storage=map=>({
  async get(keys){const names=Array.isArray(keys)?keys:typeof keys==="string"?[keys]:Object.keys(keys||{});const result={};for(const name of names)if(map.has(name))result[name]=structuredClone(map.get(name));return result},
  async set(record){for(const [k,v] of Object.entries(record))map.set(k,structuredClone(v))},
  async remove(keys){for(const k of keys)map.delete(k)},
  async setAccessLevel(){}
 });
 const chrome={
  runtime:{getManifest:()=>({version:"0.9.5"}),onInstalled:{addListener(){}},onStartup:{addListener(){}},onMessage:{addListener(){}}},
  storage:{local:storage(local),session:storage(session)},
  action:{async setBadgeText(){},async setBadgeBackgroundColor(){}},
  alarms:{async create(){},onAlarm:{addListener(){}}},
  scripting:{async executeScript(){}},
  tabs:{async get(){return{status:"complete",url:"https://www.linkedin.com/in/test"}},async sendMessage(){return{ok:true}}}
 };
 const scope=vm.createContext({chrome,URL,crypto,AbortController,Date,Promise,console,setTimeout,clearTimeout,fetch(...args){calls++;return request(...args)},decodeURIComponent,encodeURIComponent});
 vm.runInContext(source,scope,{filename:"background.js"});
 return{local,exec:code=>vm.runInContext(code,scope),setFetch:fn=>request=fn,calls:()=>calls};
}
const getItems=h=>h.local.get("outbox")||[];
const enqueue=(h,id)=>h.exec("enqueue("+JSON.stringify(payload(id))+")");
{
 const h=harness();
 for(let i=0;i<100;i++)await enqueue(h,i);
 await assert.rejects(enqueue(h,100),/Fila local cheia/);
 assert.equal(getItems(h).length,100);
 assert.equal(getItems(h)[0].request_id,"0");
 assert.equal(await enqueue(h,40),100);
}
{
 const h=harness();await h.exec('chrome.storage.local.set({deviceToken:"qa-token"})');await enqueue(h,"A");
 let release,started;const began=new Promise(resolve=>started=resolve);
 h.setFetch(()=>new Promise(resolve=>{release=resolve;started()}));
 const retry=h.exec("retryOutbox()");await began;
 await enqueue(h,"B");
 release({ok:true,status:201,json:async()=>({ok:true})});
 const result=await retry;
 assert.equal(result.sent,1);
 assert.equal(result.remaining,1);
 assert.deepEqual(getItems(h).map(x=>x.request_id),["B"],"new captures must survive in-flight retries");
 assert.equal(h.calls(),1);
}
{
 const h=harness();await h.exec('chrome.storage.local.set({deviceToken:"qa-token"})');
 await h.exec('chrome.storage.local.set({outbox:[{request_id:"future",payload:'+JSON.stringify(payload("future"))+',attempts:8,next_attempt_at:Date.now()+9000000000,dead:true}]})');
 const automatic=await h.exec("retryOutbox()");
 assert.equal(automatic.sent,0);
 assert.equal(h.calls(),0);
 const manual=await h.exec("retryOutbox(true)");
 assert.equal(manual.sent,1);
 assert.equal(manual.remaining,0);
}
{
 const h=harness();await h.exec('chrome.storage.local.set({deviceToken:"qa-token"})');await enqueue(h,"one");
 let release,started;const began=new Promise(resolve=>started=resolve);
 h.setFetch(()=>new Promise(resolve=>{release=resolve;started()}));
 const auto=h.exec("retryOutbox()");await began;
 const manual=h.exec("retryOutbox(true)");
 release({ok:true,status:201,json:async()=>({ok:true})});
 await Promise.all([auto,manual]);
 assert.equal(h.calls(),1);
 assert.equal(getItems(h).length,0);
}
{
 const h=harness();await h.exec('chrome.storage.local.set({deviceToken:"qa-token"})');await enqueue(h,"401");
 h.setFetch(async()=>({ok:false,status:401,json:async()=>({error:"expired"})}));
 const result=await h.exec("retryOutbox(true)");
 assert.equal(result.remaining,1);
 assert.equal(getItems(h).length,1);
 assert.equal(h.local.has("deviceToken"),false);
}
{
 const h=harness();
 assert.equal(h.exec('safeEndpoint("https://malicious.example/capture")'),ENDPOINT);
 assert.equal(h.exec('safeEndpoint("'+ENDPOINT+'")'),ENDPOINT);
 assert.equal(h.exec('safeEndpoint("http://br-delicate-glade-b46j1hyc-linkedin.compute.c-6.us-east-2.aws.neon.tech/")'),ENDPOINT);
}
console.log("Pulse outbox QA: 6 scenarios passed");

{
 const h=harness();
 const decide=(expected,actual,n1,n2)=>h.exec("companyRedirectDecision("+[expected,actual,n1,n2].map(JSON.stringify).join(",")+")");
 const expected="https://www.linkedin.com/company/12345",actual="https://www.linkedin.com/company/acme";
 assert.equal(decide(expected,expected,"Acme","Acme"),"same");
 assert.equal(decide(expected,actual,"Ácme","Acme"),"review");
 assert.equal(decide(expected,actual,"Acme","Other"),"blocked");
 assert.equal(decide(expected,"","Acme","Acme"),"blocked");
 assert.equal(decide(expected,actual,"Acme",""),"blocked");
 await h.exec('setState({status:"review_blocked",payload:{}})');
 await assert.rejects(h.exec("saveCurrent({},true)"),/Empresa não confirmada/);
 await h.exec('setState({status:"ready",redirectReview:true,payload:{}})');
 await assert.rejects(h.exec("saveCurrent({},false)"),/Confirme o endereço/);
}
console.log("Pulse redirect QA: 7 assertions passed");
