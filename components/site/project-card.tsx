import Link from "next/link";
import type { Project } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/** A project tile linking to its detail page. Pure presentational, no config import. */
export function ProjectCard({ project }: { project: Project }) {
  return (
    <Link
      href={`/projects/${project.slug}`}
      className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className="h-full transition-all group-hover:border-primary/40 group-hover:shadow-md">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-base">{project.name}</CardTitle>
            {project.year ? (
              <span className="shrink-0 text-xs text-muted-foreground">{project.year}</span>
            ) : null}
          </div>
          <CardDescription className="line-clamp-3">{project.description}</CardDescription>
        </CardHeader>
        {project.tags.length > 0 ? (
          <CardContent className="flex flex-wrap gap-1.5">
            {project.tags.slice(0, 5).map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </CardContent>
        ) : null}
      </Card>
    </Link>
  );
}
