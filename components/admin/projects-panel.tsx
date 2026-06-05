"use client";

import type { Project } from "@/lib/types";
import { SaveBar, EditorStatus } from "@/app/admin/_lib";
import { useKnowledgeEditor } from "@/components/admin/knowledge-chrome";
import { ProjectsEditor } from "@/components/admin/projects-editor";

/**
 * The Projects tab of /admin/knowledge — the portfolio list + SaveBar. Shares
 * the Knowledge tab shell's config editor (via context) with the header "Add"
 * button, so adding a project and editing the list never race.
 */
export function ProjectsPanel() {
  const { config, setConfig, state, error, save } = useKnowledgeEditor();

  if (!config) return <EditorStatus state={state} error={error} />;

  const setProjects = (projects: Project[]) => setConfig({ ...config, projects });

  return (
    <>
      <ProjectsEditor projects={config.projects} onChange={setProjects} />
      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}
