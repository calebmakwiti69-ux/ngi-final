// Sends an approved Resend template to the signed-in person's own address.
// The recipient, sender, subject and content are never taken from the browser.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_TEMPLATES = new Set(["welcome-email"]);
const FROM = "NGI Client Services <info@ngiclient.com>";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const reply = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, { status, headers: corsHeaders });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return reply({ error: "Please sign in" }, 401);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) return reply({ error: "Please sign in" }, 401);
    if (!user.email || !user.email_confirmed_at) {
      return reply({ error: "Confirm your email first" }, 403);
    }

    const body = await req.json().catch(() => null);
    const templateId = body?.templateId;
    if (typeof templateId !== "string" || !ALLOWED_TEMPLATES.has(templateId)) {
      return reply({ error: "Unknown email template" }, 400);
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY")?.trim();
    if (!resendApiKey) {
      console.error("RESEND_API_KEY is missing");
      return reply({ error: "Email is unavailable right now" }, 500);
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({ from: FROM, to: [user.email], template: { id: templateId } }),
    });

    if (!res.ok) {
      console.error("Resend refused the email, status", res.status);
      return reply({ error: "Email could not be sent" }, 502);
    }
    return reply({ sent: true });
  } catch (err) {
    console.error("Email function failed:", err instanceof Error ? err.name : "unknown");
    return reply({ error: "Email could not be sent" }, 500);
  }
});
