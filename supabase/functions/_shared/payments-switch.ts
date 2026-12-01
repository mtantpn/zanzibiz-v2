// Server-side payments switch. Payments stay OFF unless the project secret
// PAYMENTS_ENABLED is set to "true" (Supabase > Edge Functions > Secrets).
// Greying out the button in the UI is not enough: these functions are
// reachable directly over HTTP.
export function paymentsOff(cors: Record<string, string> = {}): Response | null {
  if ((Deno.env.get("PAYMENTS_ENABLED") || "").toLowerCase() === "true") return null;
  return new Response(JSON.stringify({ error: "Payments are switched off" }), {
    status: 503,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
