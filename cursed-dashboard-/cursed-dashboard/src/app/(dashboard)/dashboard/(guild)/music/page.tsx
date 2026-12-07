import { PageHeader } from "@/components/dashboard/page-header";
import { requireSelectedGuild } from "@/lib/guild";
import { MusicWorkspace } from "@/components/music/music-workspace";

export default async function MusicPage() {
  const guild = await requireSelectedGuild();
  return <div><PageHeader title="Music" description="Control live server playback, manage your tracks, and configure music permissions."/><MusicWorkspace key={guild.id} guildId={guild.id}/></div>;
}
