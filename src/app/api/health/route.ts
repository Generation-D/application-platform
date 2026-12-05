export async function GET() {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`,
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) {
      return Response.json({ status: "supabase unhealthy" }, { status: 503 });
    }
  } catch {
    return Response.json({ status: "supabase unreachable" }, { status: 503 });
  }
  return Response.json({ status: "ok" });
}
