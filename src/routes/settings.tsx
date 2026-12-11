import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useStudentPortalData, PortalFrame } from "@/components/student-portal";

export const Route = createFileRoute("/settings")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) throw redirect({ to: "/auth" });
  },
  head: () => ({ meta: [{ title: "Settings | North Pole Carnival" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const data = useStudentPortalData();
  return (
    <PortalFrame student={data.student} active="settings">
      <div className="portal-greeting"><div className="portal-eyebrow">YOUR ACCOUNT</div><h1>Settings <span>⚙️</span></h1><p>Manage your carnival account.</p></div>
      <section className="portal-glass-card portal-settings-card">
        <div><span className="portal-card-label">STUDENT NAME</span><b>{data.student?.name || "Loading…"}</b></div>
        <div><span className="portal-card-label">EMAIL ADDRESS</span><b>{data.student?.email || "—"}</b></div>
        <div><span className="portal-card-label">BATCH</span><b>{data.student?.batch || "—"}</b></div>
        <button className="portal-signout-button" onClick={async () => { await supabase.auth.signOut(); window.location.replace("/auth"); }}><LogOut size={17} /> Sign out</button>
      </section>
    </PortalFrame>
  );
}
