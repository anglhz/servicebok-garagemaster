import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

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

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { name, email, subject, message }: ContactRequest = await req.json();

    // Send email using a basic fetch to a mail service (you'd need to set up)
    // For now, we'll just log and send to ntfy
    console.log('Contact form submission:', { name, email, subject, message });

    // Send notification to ntfy
    try {
      const ntfyResponse = await fetch('https://ntfy.sh/Fertekz-com', {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
          'Title': `Nytt meddelande från ${name}`,
          'Priority': 'default',
          'Tags': 'email,contact'
        },
        body: `
Nytt meddelande från kontaktformuläret:

Från: ${name} (${email})
Ämne: ${subject}

Meddelande:
${message}

---
Skickat från Servicebok app
        `.trim()
      });

      if (!ntfyResponse.ok) {
        console.error('Failed to send ntfy notification:', await ntfyResponse.text());
      } else {
        console.log('Ntfy notification sent successfully');
      }
    } catch (error) {
      console.error('Error sending ntfy notification:', error);
    }

    // Send email to tommy@fertekz.com
    // Note: In a real implementation, you'd use a proper email service like Resend
    console.log(`Email would be sent to: tommy@fertekz.com`);
    console.log(`Subject: Kontakt från ${name} - ${subject}`);
    console.log(`Message: ${message}`);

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
        error: error.message 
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