import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { checkCaps, isBypassed } from "@/lib/usage/meter";

// The enforcement core, tested in isolation from the module-level windows and the
// global config. This is the cost-abuse brake — if it regresses, the bill does.

const CAPS = { siteDailyTurns: 2000, siteDailyTokens: 1_000_000, perVisitorDailyTurns: 40 };

describe("checkCaps — which cap a turn would exceed", () => {
  it("allows a turn with plenty of headroom", () => {
    expect(
      checkCaps({ siteTurns: 10, siteTokens: 5000, visitorTurns: 3, caps: CAPS, estimatedTokens: 1500 }),
    ).toBeNull();
  });

  it("blocks on the site TURN cap (the +1 turn would exceed it)", () => {
    expect(
      checkCaps({ siteTurns: 2000, siteTokens: 0, visitorTurns: 0, caps: CAPS, estimatedTokens: 1500 }),
    ).toBe("site-turns");
  });

  it("blocks on the site TOKEN cap when the estimate would push over", () => {
    expect(
      checkCaps({ siteTurns: 5, siteTokens: 999_000, visitorTurns: 1, caps: CAPS, estimatedTokens: 4000 }),
    ).toBe("site-tokens");
  });

  it("blocks on the PER-VISITOR turn cap", () => {
    expect(
      checkCaps({ siteTurns: 5, siteTokens: 5000, visitorTurns: 40, caps: CAPS, estimatedTokens: 1500 }),
    ).toBe("visitor-turns");
  });

  it("checks site caps BEFORE the visitor cap (site is the harder ceiling)", () => {
    // Both the site-turn and visitor-turn caps are at their limit; site wins.
    expect(
      checkCaps({ siteTurns: 2000, siteTokens: 0, visitorTurns: 40, caps: CAPS, estimatedTokens: 1500 }),
    ).toBe("site-turns");
  });

  it("treats the boundary correctly: at cap-1 a turn is still allowed", () => {
    expect(
      checkCaps({ siteTurns: 1999, siteTokens: 0, visitorTurns: 39, caps: CAPS, estimatedTokens: 1500 }),
    ).toBeNull();
  });
});

describe("isBypassed — who is exempt from metering", () => {
  const OLD = { OWNER_EMAIL: process.env.OWNER_EMAIL, USAGE_BYPASS_IPS: process.env.USAGE_BYPASS_IPS };

  beforeEach(() => {
    delete process.env.OWNER_EMAIL;
    delete process.env.USAGE_BYPASS_IPS;
  });
  afterEach(() => {
    if (OLD.OWNER_EMAIL === undefined) delete process.env.OWNER_EMAIL;
    else process.env.OWNER_EMAIL = OLD.OWNER_EMAIL;
    if (OLD.USAGE_BYPASS_IPS === undefined) delete process.env.USAGE_BYPASS_IPS;
    else process.env.USAGE_BYPASS_IPS = OLD.USAGE_BYPASS_IPS;
  });

  it("does NOT bypass an ordinary visitor", () => {
    expect(isBypassed({ ip: "203.0.113.7", isOwner: false, userEmail: null })).toBe(false);
  });

  it("bypasses the authenticated owner", () => {
    expect(isBypassed({ ip: "203.0.113.7", isOwner: true, userEmail: null })).toBe(true);
  });

  it("bypasses a configured trusted IP", () => {
    process.env.USAGE_BYPASS_IPS = "10.0.0.1, 203.0.113.7";
    expect(isBypassed({ ip: "203.0.113.7", isOwner: false, userEmail: null })).toBe(true);
    expect(isBypassed({ ip: "198.51.100.2", isOwner: false, userEmail: null })).toBe(false);
  });

  it("bypasses a matching OWNER_EMAIL", () => {
    process.env.OWNER_EMAIL = "me@example.com";
    expect(isBypassed({ ip: null, isOwner: false, userEmail: "me@example.com" })).toBe(true);
    expect(isBypassed({ ip: null, isOwner: false, userEmail: "someone@else.com" })).toBe(false);
  });

  it("does not bypass on a null IP / null email when nothing is configured", () => {
    expect(isBypassed({ ip: null, isOwner: false, userEmail: null })).toBe(false);
  });
});
