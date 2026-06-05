"use client";

import type { Project } from "@/lib/types";
import { useConfigEditor, SaveBar, EditorStatus } from "@/app/admin/_lib";
import { ProjectsEditor } from "@/components/admin/projects-editor";

/**
 * The Projects tab of /admin/knowledge — wraps the ProjectsEditor in its own
 * config editor + SaveBar. Self-contained so the Knowledge page (server) can
 * render it inside a client tab without lifting config state.
 */
export function ProjectsPanel() {
  const { config, setConfig, state, error, save } = useConfigEditor();

  if (!config) return <EditorStatus state={state} error={error} />;

  const setProjects = (projects: Project[]) => setConfig({ ...config, projects });

  return (
    <>
      <ProjectsEditor projects={config.projects} onChange={setProjects} />
      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}
