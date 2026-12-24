import { beforeEach, describe, expect, it, vi } from "vitest";

const queryPhases = vi.hoisted(() => vi.fn());

vi.mock("@/supabase-utils/cookiesUtilClient", () => ({
  getSupabaseServiceRoleClient: () => ({
    from: () => ({
      select: () => ({ limit: () => ({ abortSignal: queryPhases }) }),
    }),
  }),
}));

import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  const fetchAuth = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchAuth);
    fetchAuth.mockReset().mockResolvedValue(new Response("{}"));
    queryPhases.mockReset().mockResolvedValue({ error: null });
  });

  it("is ok when auth and the database answer", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("fails when the service role cannot read the database", async () => {
    queryPhases.mockResolvedValue({ error: { message: "invalid JWT" } });
    expect((await GET()).status).toBe(503);
  });

  it("fails when auth is unhealthy", async () => {
    fetchAuth.mockResolvedValue(new Response("", { status: 500 }));
    expect((await GET()).status).toBe(503);
  });

  it("fails when Supabase is unreachable", async () => {
    fetchAuth.mockRejectedValue(new Error("connection refused"));
    expect((await GET()).status).toBe(503);
  });
});
