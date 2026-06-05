"use client";

import type { ReactNode } from "react";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ProjectsPanel } from "@/components/admin/projects-panel";

/**
 * /admin/knowledge tab switcher: Documents (the corpus — passed in pre-rendered
 * from the server page) and Projects (the portfolio editor). The initial tab is
 * resolved server-side from `?tab=` so deep links (e.g. from the twin-map graph
 * or the dashboard checklist) land on the right tab without client-only
 * useSearchParams.
 */
export function KnowledgeTabs({
  documents,
  initialTab = "documents",
}: {
  documents: ReactNode;
  initialTab?: "documents" | "projects";
}) {
  return (
    <Tabs defaultValue={initialTab} className="space-y-6">
      <TabsList>
        <TabsTrigger value="documents">Documents</TabsTrigger>
        <TabsTrigger value="projects">Projects</TabsTrigger>
      </TabsList>
      <TabsContent value="documents">{documents}</TabsContent>
      <TabsContent value="projects">
        <ProjectsPanel />
      </TabsContent>
    </Tabs>
  );
}
