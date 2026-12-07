"use client";
/* eslint-disable @next/next/no-img-element -- approved provider artwork is fetched by the browser, not the dashboard server. */

import { useCallback, useEffect, useRef, useState } from "react";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Music2, Play, Pause, SkipBack, SkipForward, Shuffle, Square, GripVertical, Trash2, Radio, Headphones, Heart, Settings2 } from "lucide-react";
import type { MusicState, MusicSettings, Track, MusicLibrary } from "@/types/music";

const control = "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-fog";
const muted = "text-sm text-ash";
const time = (ms:number) => `${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,"0")}`;
const filters = ["bassboost","nightcore","vaporwave","karaoke","tremolo","vibrato","rotation","resetfilters"];
const label = (name:string) => ({bassboost:"Bass boost",resetfilters:"Reset filters"}[name] || name.charAt(0).toUpperCase()+name.slice(1));

async function json<T>(url:string, method = "GET", body?:unknown):Promise<T> {
  const response = await fetch(url, {method, cache:"no-store", credentials:"same-origin", ...(method !== "GET" ? {headers:{"Content-Type":"application/json"},body:JSON.stringify(body)} : {})});
  const data = await response.json().catch(()=>null);
  if (!response.ok) throw new Error(data?.error || "The live music service could not be reached.");
  return data as T;
}

function TrackImage({track, large=false}:{track:Track|null;large?:boolean}) {
  const size = large ? "h-28 w-28 sm:h-36 sm:w-36" : "h-12 w-12";
  return <div className={`${size} shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5 grid place-items-center`}>
    {track?.artwork ? <img src={track.artwork} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover"/> : <Music2 className="text-ash" aria-hidden/>}
  </div>;
}

export function MusicWorkspace({guildId}:{guildId:string}) {
  const base = `/api/guilds/${guildId}/music`;
  const [state,setState] = useState<MusicState|null>(null);
  const [library,setLibrary] = useState<MusicLibrary|null>(null);
  const [settings,setSettings] = useState<MusicSettings|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [libraryError,setLibraryError] = useState("");
  const [query,setQuery] = useState("");
  const [results,setResults] = useState<Track[]>([]);
  const [playlistName,setPlaylistName] = useState("");
  const [selected,setSelected] = useState("");
  const [playlistQuery,setPlaylistQuery] = useState("");
  const [volume,setVolume] = useState<number|null>(null);
  const [seek,setSeek] = useState<number|null>(null);
  const [band,setBand] = useState(0);
  const [gain,setGain] = useState(0);
  const drag = useRef<{index:number; revision:string}|null>(null);
  const dirty = useRef(false);
  const currentGuild = useRef(guildId);
  const refreshSequence = useRef(0);
  currentGuild.current = guildId;

  const refresh = useCallback(async () => {
    const sequence=++refreshSequence.current;
    try {
      const next = await json<MusicState>(base);
      if (currentGuild.current !== guildId || refreshSequence.current !== sequence) return;
      setState(next); if (!dirty.current) setSettings(next.settings); setError("");
    } catch(err) { if(currentGuild.current === guildId && refreshSequence.current === sequence) setError(err instanceof Error ? err.message : "Music is unavailable."); }
  },[base,guildId]);
  const refreshLibrary = useCallback(async () => {
    try {const next = await json<MusicLibrary>(`${base}/library`); if(currentGuild.current === guildId) {setLibrary(next);setLibraryError("");}}
    catch(err) {if(currentGuild.current === guildId) setLibraryError(err instanceof Error ? err.message : "Library is unavailable.");}
  },[base,guildId]);
  useEffect(()=>{setState(null);setLibrary(null);setSettings(null);dirty.current=false;void refresh();void refreshLibrary();const timer=window.setInterval(()=>void refresh(),7000);return()=>window.clearInterval(timer);},[refresh,refreshLibrary]);

  async function action(action:string,value?:unknown,revision?:string) {
    if (busy) return;
    setBusy(true);setNotice("");setError("");
    try {
      const data = await json<{message:string}>(`${base}/action`,"POST",{action,value,queueRevision:revision});
      if(currentGuild.current !== guildId) return;
      setNotice(data.message);setVolume(null);setSeek(null);await refresh();
      if (["playlist","favorites","savequeue"].includes(action)) await refreshLibrary();
    } catch(err) {if(currentGuild.current === guildId) setError(err instanceof Error ? err.message : "Action failed.");}
    finally {setBusy(false);}
  }
  async function search() {
    if (!query.trim() || busy) return;setBusy(true);setError("");setResults([]);
    try {const tracks = await json<Track[]>(`${base}/search`,"POST",{query});setResults(tracks);if(!tracks.length)setNotice("No matching tracks found.");}
    catch(err){setError(err instanceof Error?err.message:"Search failed.");}finally{setBusy(false);}
  }
  async function saveSettings() {
    if (!settings || busy) return;setBusy(true);setError("");
    try {const saved=await json<MusicSettings>(`${base}/settings`,"PUT",settings);dirty.current=false;setSettings(saved);setNotice("Music settings saved.");await refresh();}
    catch(err){setError(err instanceof Error?err.message:"Settings failed.");}finally{setBusy(false);}
  }
  function change<K extends keyof MusicSettings>(key:K,value:MusicSettings[K]) {dirty.current=true;setSettings(s=>s?{...s,[key]:value}:s);}
  const player = state?.player;
  const current = player?.current || null;
  const activePlaylist = library?.playlists.find(p=>p.name===selected);
  const disabled = busy || !state?.available;
  const audioDisabled = disabled || !player?.connected;
  const chooseTrack = (t:Track) => t.query || t.uri || `${t.artist} ${t.title}`;

  return <div className="space-y-5">
    {error && <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">{error} <button className="ml-2 underline" onClick={()=>void refresh()}>Refresh</button></div>}
    {notice && <p role="status" className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-fog">{notice}</p>}
    <DashboardCard title="Audio service" icon={Radio} action={<Button variant="outline" onClick={()=>void refresh()}>Refresh</Button>}>
      <div className="flex flex-wrap items-center gap-4"><span className={`rounded-full border px-3 py-1 text-xs ${state?.available?"border-emerald-400/35 text-emerald-300":"border-white/10 text-ash"}`}>{state ? state.available ? "Audio node connected" : "Audio node offline" : "Checking audio service"}</span>
      <span className={muted}>{state ? `${state.nodes.filter(n=>n.connected).length}/${state.nodes.length} nodes online` : "Waiting for live status"}</span><span className={muted}>Playback is controlled by the existing CURSED bot in your Discord voice channel.</span></div>
      {state?.available&&<p className="mt-3 text-xs text-ash">Enabled sources: {[...new Set(state.nodes.filter(n=>n.connected).flatMap(n=>n.sources))].map(s=>s==="spotify"?"Spotify (metadata)":s==="applemusic"?"Apple Music (metadata)":s).join(", ") || "none reported"}</p>}
    </DashboardCard>
    <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
      <DashboardCard title="Now playing" icon={Headphones}>
        <div className="flex gap-4 items-center"><TrackImage track={current} large/><div className="min-w-0"><div className={muted}>{player?.connected ? player.status : "Not connected"}</div><h2 className="text-xl font-semibold text-fog break-words">{current?.title || "No track playing"}</h2><p className={muted}>{current?.artist || "Join a voice channel and search for a track."}</p>{current?.requesterId && <p className="mt-2 text-xs text-ash">Requested by Discord user {current.requesterId}</p>}</div></div>
        {current && <div className="my-5"><div className="flex justify-between text-xs text-ash"><span>{time(player?.position||0)}</span><span>{current.isStream?"Live":time(current.duration)}</span></div><progress className="mt-2 h-2 w-full accent-violet-400" max={Math.max(current.duration,1)} value={Math.min(player?.position||0,current.duration)}/>{!current.isStream && <div className="mt-3 flex gap-2 items-center"><Input type="number" aria-label="Seek seconds" min={0} max={Math.floor(current.duration/1000)} value={seek??Math.floor((player?.position||0)/1000)} onChange={e=>setSeek(Number(e.target.value))}/><Button disabled={audioDisabled||seek===null} onClick={()=>void action("seek",seek)}>Seek (s)</Button></div>}</div>}
        <div className="flex flex-wrap gap-2 mt-4">
          <Button variant="outline" disabled={audioDisabled||!player?.previous.length} onClick={()=>void action("previous")}><SkipBack className="h-4 w-4 mr-1"/>Previous</Button>
          <Button disabled={audioDisabled||!current} onClick={()=>void action(player?.status==="paused"?"resume":"pause")}>{player?.status==="paused"?<Play className="h-4 w-4 mr-1"/>:<Pause className="h-4 w-4 mr-1"/>}{player?.status==="paused"?"Resume":"Pause"}</Button>
          <Button variant="outline" disabled={audioDisabled||!current} onClick={()=>void action("forceskip")}><SkipForward className="h-4 w-4 mr-1"/>Next</Button>
          <Button variant="outline" disabled={audioDisabled} onClick={()=>void action("stop")}><Square className="h-4 w-4 mr-1"/>Stop</Button>
          <Button variant="outline" disabled={disabled||Boolean(player)} onClick={()=>void action("join")}>Join</Button>
          <Button variant="outline" disabled={audioDisabled} onClick={()=>void action("movechannel")}>Move to my channel</Button>
          <Button variant="outline" disabled={audioDisabled||!current} onClick={()=>void action("favorites",{op:"add"})}><Heart className="h-4 w-4 mr-1"/>Favorite</Button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="space-y-2"><span className={muted}>Volume ({volume??player?.volume??0}%)</span><input aria-label="Volume" type="range" min={0} max={settings?.maxVolume??100} value={volume??player?.volume??0} disabled={audioDisabled} onChange={e=>setVolume(Number(e.target.value))} className="w-full accent-violet-400"/><Button variant="outline" disabled={audioDisabled||volume===null} onClick={()=>void action("volume",volume)}>Set volume</Button></label>
        <label className="space-y-2"><span className={muted}>Loop mode</span><select className={`${control} w-full`} disabled={audioDisabled} value={player?.loop||"off"} onChange={e=>void action("loop",e.target.value)}><option value="off">Off</option><option value="track">Track</option><option value="queue">Queue</option></select></label></div>
      </DashboardCard>
      <DashboardCard title="Search and queue" description="Add a track by name or supported provider URL.">
        <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void search();}}><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Artist, track or URL" maxLength={400} aria-label="Track search"/><Button disabled={disabled||!query.trim()} type="submit">Search</Button><Button disabled={disabled||!query.trim()} variant="outline" type="button" onClick={()=>void action("play",query)}>Play</Button></form>
        {!!state?.directSources.length&&<div className="mt-3 flex flex-wrap gap-2">{state.directSources.map(source=><Button key={source} size="sm" variant="outline" disabled={disabled} onClick={()=>void action("play",source)}>{source}</Button>)}</div>}
        {results.length>0 && <div className="mt-3 space-y-2">{results.map((t,i)=><div key={i} className="flex items-center gap-2 rounded-lg border border-white/10 p-2"><TrackImage track={t}/><div className="min-w-0 flex-1"><p className="truncate font-medium text-fog">{t.title}</p><p className="truncate text-xs text-ash">{t.artist} · {time(t.duration)}</p></div><Button size="sm" disabled={disabled} onClick={()=>void action("play",chooseTrack(t))}>Add</Button></div>)}</div>}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-6"><h3 className="text-sm font-semibold text-fog">Queue ({player?.queue.length??0})</h3><div className="flex gap-2"><Button size="sm" variant="outline" disabled={audioDisabled||!player?.queue.length} onClick={()=>void action("shuffle")}><Shuffle className="h-4 w-4 mr-1"/>Shuffle</Button><Button size="sm" variant="outline" disabled={audioDisabled||!player?.queue.length} onClick={()=>void action("clearqueue")}>Clear</Button></div></div>
        <div className="mt-3 space-y-2 max-h-[420px] overflow-y-auto">{!player?.queue.length && <p className={muted}>The queue is empty.</p>}{player?.queue.map((t,i)=><div key={`${i}-${t.uri||t.title}`} draggable={!audioDisabled} onDragStart={()=>{drag.current={index:i+1,revision:player.queueRevision};}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const from=drag.current;drag.current=null;if(from&&from.index!==i+1)void action("move",[from.index,i+1],from.revision);}} className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-2"><GripVertical className="h-4 w-4 text-ash" aria-hidden/><TrackImage track={t}/><div className="flex-1 min-w-0"><p className="truncate text-fog text-sm">{i+1}. {t.title}</p><p className="truncate text-xs text-ash">{t.artist} · {time(t.duration)}</p></div><Button size="sm" variant="ghost" disabled={audioDisabled||i===0} onClick={()=>void action("move",[i+1,i],player.queueRevision)} aria-label="Move track up">↑</Button><Button size="sm" variant="ghost" disabled={audioDisabled||i===player.queue.length-1} onClick={()=>void action("move",[i+1,i+2],player.queueRevision)} aria-label="Move track down">↓</Button><Button size="sm" variant="ghost" disabled={audioDisabled} onClick={()=>void action("remove",i+1,player.queueRevision)} aria-label="Remove track"><Trash2 className="h-4 w-4"/></Button></div>)}</div>
      </DashboardCard>
    </div>
    <DashboardCard title="Audio filters and equalizer" icon={Settings2}>
      <div className="flex flex-wrap gap-2">{filters.map(f=><Button key={f} variant={player?.filters[f]===true?"primary":"outline"} disabled={audioDisabled} onClick={()=>void action(f)}>{label(f)}</Button>)}</div>
      <div className="mt-4 flex flex-wrap gap-2 items-end"><label className="space-y-1"><span className={muted}>Band (0–14)</span><Input type="number" min={0} max={14} value={band} onChange={e=>setBand(Number(e.target.value))}/></label><label className="space-y-1"><span className={muted}>Gain (−0.25 to 1)</span><Input type="number" min={-0.25} max={1} step={0.05} value={gain} onChange={e=>setGain(Number(e.target.value))}/></label><Button disabled={audioDisabled} onClick={()=>void action("equalizer",[band,gain])}>Apply band</Button></div>
      <div className="mt-4 grid grid-cols-5 sm:grid-cols-[repeat(15,minmax(0,1fr))] gap-1">{Array.from({length:15},(_,i)=>{const g=player?.equalizer.find(b=>b.band===i)?.gain??0;return <div key={i} className="text-center rounded-md border border-white/10 py-1"><div className="text-xs text-ash">{i}</div><div className="text-xs text-fog">{g.toFixed(2)}</div></div>})}</div>
    </DashboardCard>
    <div className="grid gap-5 xl:grid-cols-2">
      <DashboardCard title="Your playlists and favorites" description="Personal and server-scoped. Stored in MongoDB.">
        {libraryError&&<p className="text-sm text-red-200" role="alert">{libraryError}</p>}
        <div className="flex flex-wrap gap-2"><Input value={playlistName} onChange={e=>setPlaylistName(e.target.value)} maxLength={30} placeholder="New playlist name" aria-label="Playlist name"/><Button disabled={busy||!library||!playlistName.trim()} onClick={()=>void action("playlist",{op:"create",name:playlistName})}>Create</Button><Button variant="outline" disabled={audioDisabled||!playlistName.trim()||!current&&!player?.queue.length} onClick={()=>void action("savequeue",playlistName)}>Save queue</Button></div>
        <div className="mt-3 flex gap-2"><select className={`${control} flex-1`} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose playlist</option>{library?.playlists.map(p=><option key={p.name} value={p.name}>{p.name} ({p.tracks.length})</option>)}</select><Button size="sm" disabled={disabled||!activePlaylist?.tracks.length} onClick={()=>void action("playlist",{op:"play",name:selected})}>Play</Button><Button size="sm" variant="outline" disabled={busy||!activePlaylist} onClick={()=>{if(confirm(`Delete playlist ${selected}?`))void action("playlist",{op:"delete",name:selected});}}>Delete</Button></div>
        <div className="mt-3 flex gap-2"><Input value={playlistQuery} onChange={e=>setPlaylistQuery(e.target.value)} maxLength={400} placeholder="Track name or URL" aria-label="Playlist track"/><Button variant="outline" disabled={busy||!activePlaylist||!playlistQuery.trim()} onClick={()=>void action("playlist",{op:"add",name:selected,query:playlistQuery})}>Add</Button><Button variant="outline" disabled={busy||!library||!playlistQuery.trim()} onClick={()=>void action("favorites",{op:"add",query:playlistQuery})}>Favorite</Button></div>
        <div className="mt-3 space-y-1 max-h-64 overflow-y-auto">{activePlaylist?.tracks.map((t,i)=><div key={i} className="flex gap-2 items-center rounded-lg border border-white/10 px-2 py-1"><span className="text-sm text-fog flex-1 truncate">{i+1}. {t.title}</span><Button size="sm" variant="ghost" disabled={busy} aria-label="Remove from playlist" onClick={()=>void action("playlist",{op:"remove",name:selected,index:i+1})}><Trash2 className="h-4 w-4"/></Button></div>)}</div>
      </DashboardCard>
      <DashboardCard title="Listening history" description="Tracks heard while you were present and not deafened." action={<Button size="sm" variant="outline" onClick={()=>void refreshLibrary()}>Refresh</Button>}>
        {libraryError?<p className={muted}>History is unavailable.</p>:!library?.history.length?<p className={muted}>No listening history recorded.</p>:<div className="space-y-2 max-h-80 overflow-y-auto">{library.history.map((t,i)=><div key={i} className="flex gap-2 items-center border-b border-white/10 pb-2"><div className="flex-1 min-w-0"><p className="truncate text-sm text-fog">{t.title}</p><p className="text-xs text-ash">{new Date(t.at).toLocaleString()}</p></div><Button size="sm" variant="outline" disabled={disabled} onClick={()=>void action("play",t.query)}>Play</Button></div>)}</div>}
      </DashboardCard>
    </div>
    {settings&&state&&<DashboardCard title="Music settings" description="Settings apply to this server only." icon={Settings2}>
      <form onSubmit={e=>{e.preventDefault();void saveSettings();}} className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"><label className="space-y-1"><span className={muted}>DJ role</span><select className={`${control} w-full`} value={settings.djRoleId||""} onChange={e=>change("djRoleId",e.target.value||null)}><option value="">No DJ role</option>{state.roles.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label className="space-y-1"><span className={muted}>Request channel</span><select className={`${control} w-full`} value={settings.requestChannelId||""} onChange={e=>change("requestChannelId",e.target.value||null)}><option value="">Any allowed text channel</option>{state.channels.filter(c=>c.type==="text").map(c=><option key={c.id} value={c.id}>#{c.name}</option>)}</select></label>
        {([['defaultVolume','Default volume',0,100,1],['maxVolume','Maximum volume',1,100,1],['maxQueue','Maximum queue',1,500,1],['skipRatio','Vote skip ratio',0,1,0.05],['idleSeconds','Idle timeout (seconds)',10,1800,1]] as const).map(([key,name,min,max,step])=><label key={key} className="space-y-1"><span className={muted}>{name}</span><Input type="number" value={settings[key]} min={min} max={max} step={step} onChange={e=>change(key,Number(e.target.value))}/></label>)}</div>
        <div className="flex flex-wrap gap-4">{([['djOnly','DJ-only mode'],['allowDuplicates','Allow duplicate tracks'],['stayConnected','24/7 mode'],['fairQueue','Fair queue'],['autoplay','Autoplay']] as const).map(([key,name])=><label key={key} className="flex gap-2 items-center text-sm text-fog"><input type="checkbox" checked={settings[key]} onChange={e=>change(key,e.target.checked)} className="accent-violet-400"/>{name}</label>)}</div>
        <div className="grid gap-4 md:grid-cols-2"><label className="space-y-2"><span className={muted}>Allowed voice channels (none = all)</span><select multiple size={5} className={`${control} w-full`} value={settings.allowedVoiceChannelIds} onChange={e=>change("allowedVoiceChannelIds",Array.from(e.target.selectedOptions,o=>o.value))}>{state.channels.filter(c=>c.type==="voice").map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="space-y-2"><span className={muted}>Commands restricted to DJs</span><select multiple size={5} className={`${control} w-full`} value={settings.djOnlyCommands} onChange={e=>change("djOnlyCommands",Array.from(e.target.selectedOptions,o=>o.value))}>{state.commands.map(c=><option key={c} value={c}>{c}</option>)}</select></label></div>
        <Button type="submit" disabled={busy}>Save settings</Button>
      </form>
    </DashboardCard>}
  </div>;
}
