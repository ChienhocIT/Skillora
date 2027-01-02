import type { Metadata } from "next";
import Link from "next/link";

import { Mascot, type Character, type MascotMood } from "@/components/art";
import { AskAiButton } from "@/components/ask-ai-button";
import { MarketplaceLayout } from "@/components/marketplace-layout";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Help" };

const topics: { who: Character; mood: MascotMood; title: string; text: string; action: React.ReactNode }[] = [
  {
    who: "pencil",
    mood: "happy",
    title: "I'm learning",
    text: "Find courses, retry a payment, pick up a lesson, and hand in practice work.",
    action: (
      <Button asChild variant="outline">
        <Link href="/dashboard">Open my learning</Link>
      </Button>
    ),
  },
  {
    who: "owl",
    mood: "happy",
    title: "I'm teaching",
    text: "Build a curriculum, send a course for review, and grade assignments.",
    action: (
      <Button asChild variant="outline">
        <Link href="/instructor">Open my courses</Link>
      </Button>
    ),
  },
  {
    who: "bulb",
    mood: "thinking",
    title: "Something else",
    text: "Ask Skillora AI about course access, payment status, a lesson, or your account. You need to be signed in.",
    action: (
      <AskAiButton
        size="default"
        label="Ask Skillora AI"
        prompt="Help me find the fastest way to solve my Skillora account, payment, or course access question."
      />
    ),
  },
];

export default function HelpPage() {
  return (
    <MarketplaceLayout>
      <PageHeader title="How can we help?" description="Pick the one that sounds like you." />
      <div className="grid gap-6 md:grid-cols-3">
        {topics.map((topic) => (
          <section key={topic.title} className="sticker flex flex-col items-center p-6 text-center">
            <Mascot who={topic.who} mood={topic.mood} className="w-40" />
            <h2 className="mt-4 text-xl font-extrabold">{topic.title}</h2>
            <p className="mt-2 mb-5 text-sm leading-6 text-muted-foreground">{topic.text}</p>
            <div className="mt-auto">{topic.action}</div>
          </section>
        ))}
      </div>
    </MarketplaceLayout>
  );
}
