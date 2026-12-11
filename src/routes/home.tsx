import { createFileRoute, redirect } from "@tanstack/react-router";
import { useStudentPortalData, PortalFrame, HomeDashboard } from "@/components/student-portal";

export const Route = createFileRoute("/home")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data, error } = await (await import("@/integrations/supabase/client")).supabase.auth.getSession();
    if (error || !data.session) throw redirect({ to: "/auth" });
  },
  head: () => ({ meta: [{ title: "Student Home | North Pole Carnival" }] }),
  component: HomePage,
});

function HomePage() {
  const data = useStudentPortalData();
  return <PortalFrame student={data.student} active="home"><HomeDashboard {...data} /></PortalFrame>;
}
