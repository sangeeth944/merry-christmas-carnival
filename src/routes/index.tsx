import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/auth" });
  },
  head: () => ({
    meta: [
      { title: "Christmas Carnival" },
      {
        name: "description",
        content: "A festive welcome for the campus Christmas carnival.",
      },
      { property: "og:title", content: "Christmas Carnival" },
      {
        property: "og:description",
        content: "A festive welcome for the campus Christmas carnival.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
