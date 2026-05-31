import type { ReactNode } from "react";
import { Github, Send } from "lucide-react";

import {
  PreviewAvatar,
  PreviewBadge,
  PreviewButton,
  PreviewCard,
  PreviewCardDescription,
  PreviewCardHeader,
  PreviewCardTitle,
  PreviewInput,
  PreviewLabel,
  PreviewSeparator,
} from "@/components/theme-studio/preview/primitives";

/**
 * "Cards" preview block. A denser TweakCN-style layout: revenue card, chat
 * preview, upgrade form, create-account form, team members. Each card exercises
 * a different combination of theme tokens.
 */
export function CardsBlock() {
  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-4 p-6 sm:grid-cols-2">
      <RevenueCard />
      <ChatCard />
      <UpgradePlanCard />
      <CreateAccountCard />
      <TeamMembersCard />
    </div>
  );
}

function RevenueCard() {
  return (
    <PreviewCard>
      <PreviewCardHeader>
        <PreviewCardDescription>Total revenue</PreviewCardDescription>
        <PreviewCardTitle className="text-3xl font-semibold">
          $15,231.89
        </PreviewCardTitle>
        <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
          +20.1% from last month
        </p>
      </PreviewCardHeader>
      <RevenueSparkline />
    </PreviewCard>
  );
}

function ChatCard() {
  return (
    <PreviewCard className="gap-3">
      <header className="flex items-center gap-3">
        <PreviewAvatar initials="SD" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Sofia Davis</p>
          <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
            m@example.com
          </p>
        </div>
        <PreviewBadge variant="outline">Online</PreviewBadge>
      </header>

      <div className="flex flex-col gap-2 py-1">
        <ChatBubble side="agent">Hi, how can I help you today?</ChatBubble>
        <ChatBubble side="user">
          I&apos;m having trouble with my account.
        </ChatBubble>
        <ChatBubble side="agent">What seems to be the problem?</ChatBubble>
        <ChatBubble side="user">I can&apos;t log in.</ChatBubble>
      </div>

      <form className="flex items-center gap-2">
        <PreviewInput placeholder="Type your message…" className="flex-1" />
        <PreviewButton size="sm" aria-label="Send">
          <Send className="size-3.5" />
        </PreviewButton>
      </form>
    </PreviewCard>
  );
}

function ChatBubble({ side, children }: { side: "user" | "agent"; children: ReactNode }) {
  const isUser = side === "user";
  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <span
        className="max-w-[80%] rounded-[calc(var(--radius)*1.2)] px-3 py-1.5 text-sm leading-snug"
        style={{
          backgroundColor: isUser ? "var(--primary)" : "var(--muted)",
          color: isUser ? "var(--primary-foreground)" : "var(--foreground)",
        }}
      >
        {children}
      </span>
    </div>
  );
}

function UpgradePlanCard() {
  return (
    <PreviewCard>
      <PreviewCardHeader>
        <PreviewCardTitle>Upgrade your plan</PreviewCardTitle>
        <PreviewCardDescription>
          Move to Pro to unlock unlimited generations.
        </PreviewCardDescription>
      </PreviewCardHeader>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <PreviewLabel htmlFor="theme-preview-name">Name</PreviewLabel>
          <PreviewInput id="theme-preview-name" placeholder="Evil Rabbit" />
        </div>
        <div className="flex flex-col gap-1.5">
          <PreviewLabel htmlFor="theme-preview-email">Email</PreviewLabel>
          <PreviewInput
            id="theme-preview-email"
            type="email"
            placeholder="rabbit@acme.com"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <PreviewLabel>Plan</PreviewLabel>
        <div className="grid grid-cols-2 gap-2">
          <PlanCard active title="Starter" subtitle="For tinkerers" />
          <PlanCard title="Pro" subtitle="More generations" />
        </div>
      </div>

      <div className="mt-2 flex justify-end gap-2">
        <PreviewButton variant="ghost" size="sm">
          Cancel
        </PreviewButton>
        <PreviewButton size="sm">Upgrade plan</PreviewButton>
      </div>
    </PreviewCard>
  );
}

function CreateAccountCard() {
  return (
    <PreviewCard>
      <PreviewCardHeader>
        <PreviewCardTitle>Create an account</PreviewCardTitle>
        <PreviewCardDescription>
          Sign in with one click or use your email.
        </PreviewCardDescription>
      </PreviewCardHeader>

      <div className="grid grid-cols-2 gap-2">
        <PreviewButton variant="outline" size="sm">
          <Github className="size-3.5" />
          GitHub
        </PreviewButton>
        <PreviewButton variant="outline" size="sm">
          <GoogleGlyph />
          Google
        </PreviewButton>
      </div>

      <div className="flex items-center gap-3">
        <span className="h-px flex-1" style={{ backgroundColor: "var(--border)" }} />
        <span
          className="text-[10px] uppercase tracking-wide"
          style={{ color: "var(--muted-foreground)" }}
        >
          or continue with
        </span>
        <span className="h-px flex-1" style={{ backgroundColor: "var(--border)" }} />
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-1.5">
          <PreviewLabel htmlFor="theme-preview-acct-email">Email</PreviewLabel>
          <PreviewInput
            id="theme-preview-acct-email"
            type="email"
            placeholder="m@example.com"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <PreviewLabel htmlFor="theme-preview-password">Password</PreviewLabel>
          <PreviewInput
            id="theme-preview-password"
            type="password"
            placeholder="••••••••"
          />
        </div>
      </div>

      <PreviewButton size="sm" className="w-full">
        Create account
      </PreviewButton>
    </PreviewCard>
  );
}

function TeamMembersCard() {
  return (
    <PreviewCard className="sm:col-span-2">
      <PreviewCardHeader>
        <PreviewCardTitle>Team members</PreviewCardTitle>
        <PreviewCardDescription>
          Invite people to collaborate on your themes.
        </PreviewCardDescription>
      </PreviewCardHeader>

      <div className="flex flex-col">
        <Member name="Sofia Davis" email="m@example.com" role="Owner" />
        <PreviewSeparator />
        <Member
          name="Jackson Lee"
          email="p@example.com"
          role={<PreviewBadge variant="secondary">Member</PreviewBadge>}
        />
        <PreviewSeparator />
        <Member
          name="Isabella Nguyen"
          email="i@example.com"
          role={<PreviewBadge variant="outline">Viewer</PreviewBadge>}
        />
      </div>
    </PreviewCard>
  );
}

function RevenueSparkline() {
  return (
    <svg viewBox="0 0 400 80" preserveAspectRatio="none" className="h-20 w-full">
      <defs>
        <linearGradient id="theme-preview-sparkline" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,60 L40,55 L80,58 L120,50 L160,52 L200,45 L240,48 L280,40 L320,30 L360,20 L400,10 L400,80 L0,80 Z"
        fill="url(#theme-preview-sparkline)"
      />
      <path
        d="M0,60 L40,55 L80,58 L120,50 L160,52 L200,45 L240,48 L280,40 L320,30 L360,20 L400,10"
        stroke="var(--primary)"
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}

function PlanCard({
  active,
  title,
  subtitle,
}: {
  active?: boolean;
  title: string;
  subtitle: string;
}) {
  return (
    <div
      className="flex flex-col gap-0.5 rounded-[calc(var(--radius)*0.85)] border p-3"
      style={{
        borderColor: active ? "var(--ring)" : "var(--border)",
        backgroundColor: active ? "var(--muted)" : "transparent",
      }}
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        <span
          className="inline-flex size-3 items-center justify-center rounded-full border"
          style={{ borderColor: "var(--border)" }}
        >
          {active ? (
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: "var(--primary)" }}
            />
          ) : null}
        </span>
        {title}
      </div>
      <span className="pl-5 text-xs" style={{ color: "var(--muted-foreground)" }}>
        {subtitle}
      </span>
    </div>
  );
}

function Member({ name, email, role }: { name: string; email: string; role: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex items-center gap-3">
        <PreviewAvatar
          initials={name
            .split(" ")
            .map((part) => part[0])
            .join("")}
        />
        <div className="flex flex-col">
          <span className="text-sm font-medium">{name}</span>
          <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>
            {email}
          </span>
        </div>
      </div>
      <div className="text-xs">{role}</div>
    </div>
  );
}

/** A small monochrome Google "G" so the demo doesn't reach for a brand asset. */
function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden fill="currentColor">
      <path d="M12 11v2.8h3.9c-.2 1-1.5 3-3.9 3a4.3 4.3 0 1 1 0-8.6c1.2 0 2 .5 2.5 1l1.9-1.9A6.9 6.9 0 0 0 12 4.5a7.5 7.5 0 1 0 0 15c4.3 0 7.2-3 7.2-7.3 0-.5 0-.8-.1-1.2H12Z" />
    </svg>
  );
}
