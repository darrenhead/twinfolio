import { describe, expect, it } from "vitest";

import { extractBrandSignals } from "@/lib/theme/fetch-url-signal";

describe("extractBrandSignals", () => {
  it("returns 'none' when no signals are present", () => {
    expect(extractBrandSignals("<html><body><p>plain text</p></body></html>")).toBe("none");
    expect(extractBrandSignals("")).toBe("none");
  });

  it("pulls the theme-color meta tag", () => {
    const out = extractBrandSignals('<meta name="theme-color" content="#0a0a0a">');
    expect(out).toContain("theme-color: #0a0a0a");
  });

  it("pulls the og:site_name", () => {
    const out = extractBrandSignals('<meta property="og:site_name" content="Acme Co">');
    expect(out).toContain("site name: Acme Co");
  });

  it("pulls and truncates the description to 200 chars", () => {
    const long = "x".repeat(300);
    const out = extractBrandSignals(`<meta name="description" content="${long}">`);
    const line = out.split("\n").find((l) => l.startsWith("description: "))!;
    expect(line).toBeDefined();
    expect(line.slice("description: ".length)).toHaveLength(200);
  });

  it("handles single and double quotes in attributes", () => {
    const out = extractBrandSignals("<meta name='theme-color' content='#fff'>");
    expect(out).toContain("theme-color: #fff");
  });

  it("collects colors across hex, rgb(a), hsl(a) and oklch forms", () => {
    const html = `<style>
      a { color: #ff0000; }
      b { color: rgb(0, 128, 255); }
      c { color: hsl(120, 50%, 50%); }
      d { color: oklch(0.7 0.1 200); }
    </style>`;
    const out = extractBrandSignals(html);
    const line = out.split("\n").find((l) => l.startsWith("frequent colors: "))!;
    expect(line).toContain("#ff0000");
    expect(line).toContain("rgb(0, 128, 255)");
    expect(line).toContain("hsl(120, 50%, 50%)");
    expect(line).toContain("oklch(0.7 0.1 200)");
  });

  it("orders colors by frequency, most frequent first", () => {
    const html = "#aaaaaa #aaaaaa #aaaaaa #bbbbbb";
    const out = extractBrandSignals(html);
    const line = out.split("\n").find((l) => l.startsWith("frequent colors: "))!;
    const colors = line.slice("frequent colors: ".length).split(", ");
    expect(colors[0]).toBe("#aaaaaa");
    expect(colors).toContain("#bbbbbb");
  });

  it("caps frequent colors at 8", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `#${i}${i}${i}${i}${i}${i}`).join(" ");
    const out = extractBrandSignals(ten);
    const line = out.split("\n").find((l) => l.startsWith("frequent colors: "))!;
    expect(line.slice("frequent colors: ".length).split(", ")).toHaveLength(8);
  });

  it("lowercases collected colors so casing variants merge", () => {
    const out = extractBrandSignals("#ABCDEF #abcdef");
    const line = out.split("\n").find((l) => l.startsWith("frequent colors: "))!;
    const colors = line.slice("frequent colors: ".length).split(", ");
    expect(colors).toEqual(["#abcdef"]);
  });

  it("extracts brand CSS custom properties", () => {
    const html = ":root { --primary: #ff0000; --accent: #00ff00; --unrelated: 4px; }";
    const out = extractBrandSignals(html);
    const line = out.split("\n").find((l) => l.startsWith("css vars: "))!;
    expect(line).toContain("--primary: #ff0000");
    expect(line).toContain("--accent: #00ff00");
    expect(line).not.toContain("--unrelated");
  });

  it("dedupes identical CSS custom properties", () => {
    const html = ":root { --primary: #ff0000; } .dark { --primary: #ff0000; }";
    const out = extractBrandSignals(html);
    const line = out.split("\n").find((l) => l.startsWith("css vars: "))!;
    expect(line.slice("css vars: ".length).split("; ")).toEqual(["--primary: #ff0000"]);
  });

  it("combines every signal type into newline-joined output", () => {
    const html = `
      <meta name="theme-color" content="#101010">
      <meta property="og:site_name" content="Studio">
      <meta name="description" content="A design studio.">
      <style>:root { --primary: #ff0000; } a { color: #ff0000; }</style>`;
    const out = extractBrandSignals(html);
    expect(out).toContain("theme-color: #101010");
    expect(out).toContain("site name: Studio");
    expect(out).toContain("description: A design studio.");
    expect(out).toContain("frequent colors: ");
    expect(out).toContain("css vars: --primary: #ff0000");
    expect(out.split("\n").length).toBe(5);
  });
});
