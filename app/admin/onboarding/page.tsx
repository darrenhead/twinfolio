import { readdirSync } from "node:fs";
import { join } from "node:path";
import { config } from "@/lib/config";
import { OnboardingStepper, type Step } from "./stepper";

function contentHasFiles(dir: string): boolean {
  try {
    const entries = readdirSync(join(process.cwd(), dir), { withFileTypes: true });
    return entries.some((e) => e.isFile() && /\.(md|mdx|txt|pdf)$/i.test(e.name));
  } catch {
    return false;
  }
}

export default function OnboardingPage() {
  const personaEdited =
    config.persona.name !== "Your Name" && config.persona.name !== "Alex Rivers";

  const steps: Step[] = [
    {
      id: "identity",
      title: "Identity",
      href: "/admin/identity",
      done: personaEdited,
      summary:
        "Tell your twin who it is: name, role, a short bio, voice/positioning, guardrails, and the projects it can talk about.",
      todo: "Replace the demo persona and add at least one project.",
    },
    {
      id: "branding",
      title: "Branding",
      href: "/admin/branding",
      done: config.site.name !== "Twinfolio",
      summary: "Set the site name, tagline, social links, and the 'Powered by' badge.",
      todo: "Name your site and add your links.",
    },
    {
      id: "theme",
      title: "Theme",
      href: "/admin/theme",
      done: config.site.name !== "Twinfolio",
      summary: "Pick colors, radius, fonts, and shadows in the live Theme Studio.",
      todo: "Make the look yours, then Apply.",
    },
    {
      id: "corpus",
      title: "Corpus",
      href: "/admin/corpus",
      done: contentHasFiles(config.rag.contentDir) && config.rag.storeName.trim().length > 0,
      summary:
        "Drop your real story (markdown / pdf / txt) into the content folder and index it into a Gemini File Search store.",
      todo: "Add files to content/ and run the corpus sync.",
    },
    {
      id: "models",
      title: "Models",
      href: "/admin/models",
      done: Boolean(process.env.OPENROUTER_API_KEY),
      summary: "Choose the default model and cheap/balanced/best presets from the OpenRouter catalog.",
      todo: "Add an OPENROUTER_API_KEY and pick a default model.",
    },
    {
      id: "deploy",
      title: "Deploy",
      href: "/admin/deploy",
      done: false,
      summary: "Run the preflight checklist and ship to Vercel.",
      todo: "Set your env vars and deploy.",
    },
  ];

  const firstUndone = steps.find((s) => !s.done)?.id ?? steps[0].id;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Onboarding</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A guided, resumable path from demo to deployed. Pick up wherever you left off — completed
          steps are marked.
        </p>
      </header>
      <OnboardingStepper steps={steps} initial={firstUndone} />
    </div>
  );
}
