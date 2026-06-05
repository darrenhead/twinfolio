import { describe, expect, it } from "vitest";

import { validUrl } from "./fetch-url";

describe("validUrl", () => {
  it("coerces a scheme-less domain to https", () => {
    const u = validUrl("taberu.ai");
    expect(u?.protocol).toBe("https:");
    expect(u?.hostname).toBe("taberu.ai");
  });

  it("coerces a scheme-less domain with subdomain + path to https", () => {
    const u = validUrl("www.taberu.ai/x");
    expect(u?.protocol).toBe("https:");
    expect(u?.hostname).toBe("www.taberu.ai");
    expect(u?.pathname).toBe("/x");
  });

  it("trims surrounding whitespace before coercing", () => {
    expect(validUrl("  taberu.ai  ")?.href).toBe("https://taberu.ai/");
  });

  it("leaves an explicit http:// URL as http (no upgrade)", () => {
    expect(validUrl("http://example.com")?.protocol).toBe("http:");
  });

  it("keeps an explicit https:// URL", () => {
    expect(validUrl("https://example.com/page")?.protocol).toBe("https:");
  });

  it("rejects a non-http(s) scheme even when explicit", () => {
    expect(validUrl("ftp://example.com")).toBeNull();
    expect(validUrl("file:///etc/passwd")).toBeNull();
  });

  it("still blocks SSRF hosts after coercion", () => {
    expect(validUrl("localhost")).toBeNull();
    expect(validUrl("127.0.0.1")).toBeNull();
    expect(validUrl("169.254.169.254")).toBeNull(); // cloud metadata
    expect(validUrl("http://192.168.1.1")).toBeNull();
  });

  it("returns null for unparseable input", () => {
    expect(validUrl("")).toBeNull();
    expect(validUrl("   ")).toBeNull();
  });
});
