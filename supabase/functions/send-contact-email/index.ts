import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@4.0.1";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ContactRequest {
  name: string;
  email: string;
  subject: string;
  message: string;
}

// Rate limiting storage (simple in-memory for edge functions)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS = 5; // Max 5 requests per 15 minutes per IP

// Input sanitization and validation
function sanitizeInput(input: string): string {
  if (typeof input !== 'string') return '';
  
  // Remove potentially dangerous characters and normalize
  return input
    .trim()
    .replace(/[<>&"']/g, '') // Remove HTML/script injection chars
    .replace(/\s+/g, ' ') // Normalize whitespace
    .substring(0, 1000); // Limit length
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
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

function validateContactInput(data: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length < 2) {
    errors.push('Name must be at least 2 characters long');
  }
  if (data.name && data.name.length > 100) {
    errors.push('Name must be less than 100 characters');
  }
  
  if (!data.email || !validateEmail(data.email)) {
    errors.push('Valid email is required');
  }
  
  if (!data.message || typeof data.message !== 'string' || data.message.trim().length < 10) {
    errors.push('Message must be at least 10 characters long');
  }
  if (data.message && data.message.length > 2000) {
    errors.push('Message must be less than 2000 characters');
  }
  
  if (data.subject && data.subject.length > 200) {
    errors.push('Subject must be less than 200 characters');
  }
  
  return { valid: errors.length === 0, errors };
}

function checkRateLimit(identifier: string): { allowed: boolean; resetTime?: number } {
  const now = Date.now();
  const key = identifier;
  const existing = rateLimitStore.get(key);
  
  if (!existing || now > existing.resetTime) {
    // First request or window expired, reset
    rateLimitStore.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }
  
  if (existing.count >= MAX_REQUESTS) {
    return { allowed: false, resetTime: existing.resetTime };
  }
  
  // Increment counter
  existing.count++;
  rateLimitStore.set(key, existing);
  return { allowed: true };
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Only allow POST requests
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ success: false, error: 'Method not allowed' }),
      { 
        status: 405, 
        headers: { "Content-Type": "application/json", ...corsHeaders }
      }
    );
  }

  try {
    // Check request size limit (10KB max)
    const contentLength = req.headers.get('content-length');
    if (contentLength && parseInt(contentLength) > 10240) {
      console.log('Request rejected: Content too large');
      return new Response(
        JSON.stringify({ success: false, error: 'Request too large' }),
        { 
          status: 413, 
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    // Get client IP for rate limiting
    const clientIP = req.headers.get('x-forwarded-for') || 
                     req.headers.get('x-real-ip') || 
                     'unknown';

    // Check rate limiting
    const rateLimitCheck = checkRateLimit(clientIP);
    if (!rateLimitCheck.allowed) {
      const resetInMinutes = Math.ceil((rateLimitCheck.resetTime! - Date.now()) / 60000);
      console.log(`Rate limit exceeded for IP: ${clientIP}`);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Too many requests. Try again in ${resetInMinutes} minutes.` 
        }),
        { 
          status: 429, 
          headers: { 
            "Content-Type": "application/json", 
            "Retry-After": resetInMinutes.toString(),
            ...corsHeaders 
          }
        }
      );
    }

    // Parse and validate request body
    let requestData;
    try {
      requestData = await req.json();
    } catch (parseError) {
      console.log('Request rejected: Invalid JSON');
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid request format' }),
        { 
          status: 400, 
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    // Validate input
    const validation = validateContactInput(requestData);
    if (!validation.valid) {
      console.log('Request rejected: Validation failed', validation.errors);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Validation failed: ${validation.errors.join(', ')}` 
        }),
        { 
          status: 400, 
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    // Extract and sanitize inputs
    const name = sanitizeInput(requestData.name);
    const email = sanitizeInput(requestData.email);
    const subject = requestData.subject ? sanitizeInput(requestData.subject) : '';
    const message = sanitizeInput(requestData.message);

    console.log('Contact form submission (sanitized):', { name, email, subject: subject || 'No subject', messageLength: message.length });

    // Send email to tommy@fertekz.com using Resend
    try {
      const fromDisplay = Deno.env.get('RESEND_FROM_NAME') || 'Servicebok';
      const rawFromEmail = (Deno.env.get('RESEND_FROM_EMAIL') || '').trim();
      
      let from: string;
      if (rawFromEmail.includes('<') && rawFromEmail.includes('>')) {
        // Already in "Name <email>" format, use as-is
        from = rawFromEmail;
      } else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawFromEmail)) {
        // Valid plain email address
        from = `${fromDisplay} <${rawFromEmail}>`;
      } else {
        // Invalid or empty, fallback
        console.warn('Invalid RESEND_FROM_EMAIL, falling back to onboarding@resend.dev');
        from = `${fromDisplay} <onboarding@resend.dev>`;
      }
      console.log('Using from address:', from);
      const toEnv = Deno.env.get('CONTACT_RECIPIENTS') || 'tommy@fertekz.com';
      const to = toEnv.split(',').map(e => e.trim()).filter(Boolean);

      const emailResponse = await resend.emails.send({
        from,
        to,
        subject: subject ? `Kontakt från ${escapeHtml(name)} - ${escapeHtml(subject)}` : `Kontakt från ${escapeHtml(name)}`,
        replyTo: [email],
        html: `
          <h2>Nytt meddelande från kontaktformuläret</h2>
          <p><strong>Från:</strong> ${escapeHtml(name)}</p>
          <p><strong>E-post:</strong> ${escapeHtml(email)}</p>
          ${subject ? `<p><strong>Ämne:</strong> ${escapeHtml(subject)}</p>` : ''}
          
          <h3>Meddelande:</h3>
          <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
          
          <hr>
          <p><em>Skickat från Servicebok app</em></p>
          <p style="color: #666; font-size: 12px;">IP: ${clientIP} | Timestamp: ${new Date().toISOString()}</p>
        `,
      });

      if ((emailResponse as any)?.error) {
        const err: any = (emailResponse as any).error;
        console.error('Resend error:', err);
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: err.error || 'Email provider error. Verifiera domänen på resend.com och uppdatera RESEND_FROM_EMAIL/CONTACT_RECIPIENTS.' 
          }),
          { 
            status: 502, 
            headers: { "Content-Type": "application/json", ...corsHeaders }
          }
        );
      }

      console.log("Email sent successfully:", emailResponse);

      // Send to n8n webhook
      try {
        await fetch("https://n8n.fertekz.com/webhook-test/96809f01-6a07-4ae3-8985-7eaf6713ad1d", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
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
        console.log('n8n webhook sent successfully');
      } catch (error) {
        console.error('Error sending n8n webhook:', error);
        // Don't fail the whole request if n8n fails
      }

    } catch (emailError) {
      console.error('Error sending email:', emailError);
      throw new Error('Failed to send email');
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Meddelande skickat framgångsrikt!' 
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  } catch (error: any) {
    console.error("Error in send-contact-email function:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: 'An error occurred while processing your request' 
      }),
      {
        status: 500,
        headers: { 
          "Content-Type": "application/json", 
          ...corsHeaders 
        },
      }
    );
  }
};

serve(handler);