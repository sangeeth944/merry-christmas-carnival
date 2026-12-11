import { createFileRoute, redirect } from "@tanstack/react-router";
import { useStudentPortalData, PortalFrame, LiveLeaderboard } from "@/components/student-portal";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/leaderboard")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) throw redirect({ to: "/auth" });
  },
  head: () => ({ meta: [{ title: "Leaderboard | North Pole Carnival" }] }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const data = useStudentPortalData();
  return <PortalFrame student={data.student} active="leaderboard"><LiveLeaderboard {...data} /></PortalFrame>;
}
