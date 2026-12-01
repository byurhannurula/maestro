/* eslint-disable sonarjs/no-hardcoded-ip -- fixture addresses for header parsing */
import { describe, expect, it } from "vitest";
import { clientIp, FailureLimiter } from "@/lib/rate-limit";

describe("FailureLimiter", () => {
  it("blocks after max failures and unblocks when the window ends", () => {
    let t = 0;
    const l = new FailureLimiter(3, 1000, () => t);
    for (let i = 0; i < 3; i++) {
      expect(l.blocked("a")).toBe(false);
      l.fail("a");
    }
    expect(l.blocked("a")).toBe(true);
    expect(l.blocked("b")).toBe(false);
    t = 1000;
    expect(l.blocked("a")).toBe(false);
  });

  it("reset clears a key", () => {
    const l = new FailureLimiter(1, 1000);
    l.fail("a");
    expect(l.blocked("a")).toBe(true);
    l.reset("a");
    expect(l.blocked("a")).toBe(false);
  });
});

describe("clientIp", () => {
  it("prefers Cloudflare's header, then the first forwarded hop", () => {
    expect(
      clientIp(new Headers({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" })),
    ).toBe("1.1.1.1");
    expect(clientIp(new Headers({ "x-forwarded-for": "3.3.3.3, 10.0.0.1" }))).toBe("3.3.3.3");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
