import { useEffect } from "react";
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
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const timer = window.setTimeout(() => {
      document.getElementById(decodeURIComponent(hash))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 180);
    return () => window.clearTimeout(timer);
  }, []);
  return <PortalFrame student={data.student} active="qr"><CarnivalQRDashboard student={data.student} /></PortalFrame>;
}
