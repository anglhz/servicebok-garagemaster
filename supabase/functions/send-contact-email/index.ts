import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
// import { Resend } from "https://esm.sh/resend@4.0.1";

// const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Rate limiting (in-memory)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 5;

function sanitizeInput(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .trim()
    .replace(/[<>&"']/g, "")
    .replace(/\s+/g, " ")
    .substring(0, 1000);
}

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function validateInput(data: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!data.name || typeof data.name !== "string" || data.name.trim().length < 2)
    errors.push("Name must be at least 2 characters");
  if (data.name && data.name.length > 100) errors.push("Name too long");
  if (!data.email || !validateEmail(data.email)) errors.push("Valid email required");
  if (!data.message || typeof data.message !== "string" || data.message.trim().length < 10)
    errors.push("Message must be at least 10 characters");
  if (data.message && data.message.length > 2000) errors.push("Message too long");
  if (data.subject && data.subject.length > 200) errors.push("Subject too long");
  return { valid: errors.length === 0, errors };
}

function checkRateLimit(id: string): { allowed: boolean; resetTime?: number } {
  const now = Date.now();
  const existing = rateLimitStore.get(id);
  if (!existing || now > existing.resetTime) {
    rateLimitStore.set(id, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }
  if (existing.count >= MAX_REQUESTS) return { allowed: false, resetTime: existing.resetTime };
  existing.count++;
  return { allowed: true };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ success: false, error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  try {
    // Size check
    const contentLength = req.headers.get("content-length");
    if (contentLength && parseInt(contentLength) > 10240) {
      return new Response(JSON.stringify({ success: false, error: "Request too large" }), {
        status: 413,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Rate limit
    const clientIP = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
    const rl = checkRateLimit(clientIP);
    if (!rl.allowed) {
      const mins = Math.ceil((rl.resetTime! - Date.now()) / 60000);
      return new Response(
        JSON.stringify({ success: false, error: `Too many requests. Try again in ${mins} minutes.` }),
        {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": mins.toString(), ...corsHeaders },
        },
      );
    }

    // Parse body
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ success: false, error: "Invalid request format" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Validate
    const validation = validateInput(body);
    if (!validation.valid) {
      return new Response(JSON.stringify({ success: false, error: validation.errors.join(", ") }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const name = sanitizeInput(body.name);
    const email = sanitizeInput(body.email);
    const subject = body.subject ? sanitizeInput(body.subject) : "";
    const message = sanitizeInput(body.message);

    console.log("Contact form:", { name, email, subject: subject || "(none)", len: message.length });

    // --- Resend email (commented out for now) ---
    // const emailResponse = await resend.emails.send({
    //   from: 'Servicebok <onboarding@resend.dev>',
    //   to: ['tommy@fertekz.com'],
    //   subject: subject ? `Kontakt från ${escapeHtml(name)} - ${escapeHtml(subject)}` : `Kontakt från ${escapeHtml(name)}`,
    //   replyTo: [email],
    //   html: `
    //     <h2>Nytt meddelande från kontaktformuläret</h2>
    //     <p><strong>Från:</strong> ${escapeHtml(name)}</p>
    //     <p><strong>E-post:</strong> ${escapeHtml(email)}</p>
    //     ${subject ? `<p><strong>Ämne:</strong> ${escapeHtml(subject)}</p>` : ''}
    //     <h3>Meddelande:</h3>
    //     <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
    //     <hr>
    //     <p><em>Skickat från Servicebok app</em></p>
    //   `,
    // });
    //
    // if ((emailResponse as any)?.error) {
    //   console.error('Resend error:', (emailResponse as any).error);
    //   return new Response(JSON.stringify({ success: false, error: 'Failed to send email' }), {
    //     status: 502, headers: { "Content-Type": "application/json", ...corsHeaders }
    //   });
    // }
    //
    // console.log('Email sent:', emailResponse);
    // --- End Resend ---

    // n8n webhook (primary delivery)
    const n8nResponse = await fetch("https://n8n.fertekz.com/webhook/96809f01-6a07-4ae3-8985-7eaf6713ad1d", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        website: "servicebok.fertekz.com",
        type: "contact_form",
        name,
        email,
        subject,
        message,
        timestamp: new Date().toISOString(),
      }),
    });

    if (!n8nResponse.ok) {
      console.error("n8n webhook failed:", n8nResponse.status, n8nResponse.statusText);
      return new Response(JSON.stringify({ success: false, error: "Failed to send message" }), {
        status: 502,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log("n8n webhook sent successfully");

    return new Response(JSON.stringify({ success: true, message: "Meddelande skickat!" }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ success: false, error: "An error occurred" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
