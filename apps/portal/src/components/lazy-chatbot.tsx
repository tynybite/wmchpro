"use client";

import dynamic from "next/dynamic";

const AIChatbot = dynamic(
  () => import("@/components/AIChatbot").then((m) => m.AIChatbot),
  { ssr: false },
);

export function LazyChatbot() {
  return <AIChatbot />;
}
