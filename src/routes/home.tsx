import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/home")({
  beforeLoad: async () => {
    // Supabase browser storage is unavailable during SSR. The client-side
    // navigation/load below performs the actual session check.
    if (typeof window === "undefined") return;

    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) {
      throw redirect({ to: "/auth" });
    }
  },
  head: () => ({
    meta: [
      { title: "Home | Christmas Carnival" },
      { name: "description", content: "Student home for the Christmas Carnival." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (active && (error || !data.session)) {
        window.location.replace("/auth");
      }
    });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        window.location.replace("/auth");
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Intentionally blank: the ticket, points, and QR dashboard will be added later.
  return <main className="min-h-screen bg-background" aria-label="Student home" />;
}
