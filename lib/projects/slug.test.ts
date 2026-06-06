import { describe, expect, it } from "vitest";

import { nextProjectSlug } from "@/lib/projects/slug";

describe("nextProjectSlug", () => {
  it("starts at project-1 for an empty corpus of projects", () => {
    expect(nextProjectSlug([])).toBe("project-1");
  });

  it("numbers by the current count for contiguous projects", () => {
    expect(nextProjectSlug(["project-1"])).toBe("project-2");
    expect(nextProjectSlug(["project-1", "project-2"])).toBe("project-3");
    expect(nextProjectSlug(["project-1", "project-2", "project-3"])).toBe("project-4");
  });

  it("bumps past a collision left by a deleted project", () => {
    // project-2 was deleted: count is 2 → candidate project-3 already exists →
    // bump to project-4 so the new project can't shadow project-3.
    expect(nextProjectSlug(["project-1", "project-3"])).toBe("project-4");
  });

  it("keeps bumping through a run of taken slugs", () => {
    expect(nextProjectSlug(["project-3", "project-4"])).toBe("project-5");
    expect(nextProjectSlug(["project-2", "project-3", "project-5"])).toBe("project-4");
  });

  it("ignores custom (non project-N) slugs when numbering, by count", () => {
    // No project-N exists, so the count-based candidate is free and wins.
    expect(nextProjectSlug(["about", "work"])).toBe("project-3");
    expect(nextProjectSlug(["intro"])).toBe("project-2");
  });

  it("treats a custom slug that collides with the candidate as taken", () => {
    // Someone named a project literally "project-2": count is 1 → candidate
    // project-2 is taken → bump to project-3.
    expect(nextProjectSlug(["project-2"])).toBe("project-3");
  });

  it("is deterministic regardless of input order", () => {
    expect(nextProjectSlug(["project-2", "project-1"])).toBe("project-3");
    expect(nextProjectSlug(["project-1", "project-2"])).toBe("project-3");
  });

  it("does not mutate the input array", () => {
    const slugs = ["project-1"];
    nextProjectSlug(slugs);
    expect(slugs).toEqual(["project-1"]);
  });
});
