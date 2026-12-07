import { type NextRequest } from "next/server";
import { verifyGuildManageAccess } from "@/lib/guild-auth";
import { botApiRequest } from "@/lib/bot-api";
import { botApiErrorResponse } from "@/lib/bot-api-route";
import { readJsonBody } from "@/lib/api-route-helpers";
import { proxyMusicRequest } from "@/lib/music-proxy";

export const maxDuration = 60;
type Params = { params: Promise<{ guildId: string; part?: string[] }> };

async function handler(request: NextRequest, { params }: Params) {
  const {guildId, part = []} = await params;
  return proxyMusicRequest(request,guildId,part,{
    verify:()=>verifyGuildManageAccess(request,guildId),readBody:()=>readJsonBody(request),
    forward:(path,init)=>botApiRequest<unknown>(path,init),failure:error=>botApiErrorResponse(error,"Music service is unavailable.")
  });
}
export const GET = handler;
export const POST = handler;
export const PUT = handler;
