import { createLogger } from "@/logger/logger";
import { getSupabaseServiceRoleClient } from "@/supabase-utils/cookiesUtilClient";

const log = createLogger("api/health");

async function checkAuth(signal: AbortSignal) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`,
    {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
      cache: "no-store",
      signal,
    },
  );
  if (!res.ok) throw new Error(`Supabase Auth returned ${res.status}`);
}

async function checkDatabase(signal: AbortSignal) {
  const { error } = await getSupabaseServiceRoleClient()
    .from("phase_table")
    .select("phaseid")
    .limit(1)
    .abortSignal(signal);
  if (error) throw new Error(`Database query failed: ${error.message}`);
}

export async function GET() {
  const signal = AbortSignal.timeout(4000);
  try {
    await Promise.all([checkAuth(signal), checkDatabase(signal)]);
  } catch (error) {
    log.error(String(error));
    return Response.json({ status: "supabase unhealthy" }, { status: 503 });
  }
  return Response.json({ status: "ok" });
}
