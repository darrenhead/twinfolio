"use client";

import { ProjectsList } from "@/components/admin/projects-list";

/**
 * The Projects tab of /admin/knowledge — a compact list of portfolio projects,
 * each a row linking into its own detail editor. The list reads config from the
 * Knowledge tab shell's shared editor (via context), so adding a project (header
 * "Add") and the list never race. Editing + saving a single project happens on
 * its detail page (project-detail-editor), which owns its own config editor.
 */
export function ProjectsPanel() {
  return <ProjectsList />;
}
