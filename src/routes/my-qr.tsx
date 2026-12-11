import { createFileRoute, redirect } from "@tanstack/react-router";
import { useStudentPortalData, PortalFrame, CarnivalQRDashboard } from "@/components/student-portal";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/my-qr")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) throw redirect({ to: "/auth" });
  },
  head: () => ({ meta: [{ title: "My QR | North Pole Carnival" }] }),
  component: MyQRPage,
});

function MyQRPage() {
  const data = useStudentPortalData();
  return <PortalFrame student={data.student} active="qr"><CarnivalQRDashboard student={data.student} /></PortalFrame>;
}
