import { afterEach, describe, expect, it, vi } from "vitest";
import { safeRandomId } from "./safeId";

describe("safeRandomId", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns unique non-empty IDs with standard crypto", () => {
    const a = safeRandomId();
    const b = safeRandomId();
    expect(a.length).toBeGreaterThan(10);
    expect(b.length).toBeGreaterThan(10);
    expect(a).not.toBe(b);
  });

  it("falls back to getRandomValues RFC4122 v4 format when randomUUID is missing", () => {
    const original = globalThis.crypto;
    vi.stubGlobal("crypto", {
      getRandomValues: (arr: Uint8Array) => original.getRandomValues(arr)
    });

    const id = safeRandomId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("falls back safely when crypto is completely unavailable", () => {
    vi.stubGlobal("crypto", undefined);
    const id = safeRandomId();
    expect(id.startsWith("id-")).toBe(true);
    expect(id.length).toBeGreaterThan(10);
  });
});
