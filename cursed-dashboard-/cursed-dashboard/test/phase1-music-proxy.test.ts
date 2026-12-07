import {test} from "node:test";
import assert from "node:assert/strict";
import {proxyMusicRequest} from "../src/lib/music-proxy.ts";

const guild="123456789012345678", actor="223456789012345678", other="323456789012345678";
const url=`https://dashboard.example/api/guilds/${guild}/music`;
function services(allowed=true){
  const calls:{path:string;init:RequestInit}[]=[];
  return {calls,verify:async()=>allowed?{ok:true as const,userId:actor}:{ok:false as const,status:403,error:"denied"},readBody:async()=>({ok:true as const,body:{action:"pause",userId:other}}),forward:async(path:string,init:RequestInit)=>{calls.push({path,init});return {ok:true}},failure:()=>Response.json({error:"backend unavailable"},{status:503})};
}
test("proxy uses only authenticated actor identity, preserves scoped guild path and omits caller authorization",async()=>{
  const svc=services();const request=new Request(`${url}/action`,{method:"POST",headers:{"content-type":"application/json",origin:"https://dashboard.example","x-cursed-user-id":other,authorization:"untrusted"},body:"{}"});
  const response=await proxyMusicRequest(request,guild,["action"],svc);assert.equal(response.status,200);assert.equal(svc.calls.length,1);
  assert.equal(svc.calls[0]?.path,`guilds/${guild}/music/action`);const headers=new Headers(svc.calls[0]?.init.headers);
  assert.equal(headers.get("x-cursed-user-id"),actor);assert.equal(headers.has("authorization"),false);assert.equal(response.headers.get("cache-control"),"no-store");
});
test("authorization, routing, origin and content-type failures never call the backend",async()=>{
  const denied=services(false);assert.equal((await proxyMusicRequest(new Request(url),guild,[],denied)).status,403);assert.equal(denied.calls.length,0);
  const svc=services();assert.equal((await proxyMusicRequest(new Request(url),guild,["settings"],svc)).status,404);
  assert.equal((await proxyMusicRequest(new Request(`${url}/action`,{method:"POST",headers:{origin:"https://elsewhere.example","content-type":"application/json"},body:"{}"}),guild,["action"],svc)).status,403);
  assert.equal((await proxyMusicRequest(new Request(`${url}/action`,{method:"POST",body:"{}"}),guild,["action"],svc)).status,415);assert.equal(svc.calls.length,0);
});
