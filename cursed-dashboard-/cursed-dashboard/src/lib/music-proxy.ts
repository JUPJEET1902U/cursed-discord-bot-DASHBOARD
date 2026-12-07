type Access = {ok:true;userId:string} | {ok:false;status:number;error:string};
type BodyResult = {ok:true;body:unknown} | {ok:false;response:Response};

export async function proxyMusicRequest(request:Request, guildId:string, part:string[], services:{
  verify:()=>Promise<Access>;
  readBody:()=>Promise<BodyResult>;
  forward:(path:string, init:RequestInit)=>Promise<unknown>;
  failure:(error:unknown)=>Response;
}):Promise<Response> {
  const suffix=part.join("/");
  const allowed:Record<string,string[]>={GET:["","library"],POST:["search","action"],PUT:["settings"]};
  if(!/^\d{17,20}$/.test(guildId)||!allowed[request.method]?.includes(suffix))return Response.json({error:"Unknown music route."},{status:404});
  const access=await services.verify();
  if(!access.ok)return Response.json({error:access.error},{status:access.status});
  // The browser's headers and payload never establish an actor identity.
  const headers=new Headers({"x-cursed-user-id":access.userId});
  let body:string|undefined;
  if(request.method!=="GET"){
    const origin=request.headers.get("origin");
    if(origin&&origin!==new URL(request.url).origin)return Response.json({error:"Origin is not allowed."},{status:403});
    if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return Response.json({error:"JSON body required."},{status:415});
    const result=await services.readBody();
    if(!result.ok)return result.response;
    headers.set("Content-Type","application/json");body=JSON.stringify(result.body);
  }
  try {
    const data=await services.forward(`guilds/${guildId}/music${suffix?`/${suffix}`:""}`,{method:request.method,headers,body,signal:AbortSignal.timeout(request.method==="GET"?10000:55000)});
    return Response.json(data,{headers:{"Cache-Control":"no-store"}});
  }catch(error){return services.failure(error);}
}
