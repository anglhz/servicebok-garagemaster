import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";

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

    // Send email to tommy@fertekz.com using Resend
    try {
      const emailResponse = await resend.emails.send({
        from: "Servicebok <onboarding@resend.dev>",
        to: ["tommy@fertekz.com"],
        subject: subject ? `Kontakt från ${name} - ${subject}` : `Kontakt från ${name}`,
        html: `
          <h2>Nytt meddelande från kontaktformuläret</h2>
          <p><strong>Från:</strong> ${name}</p>
          <p><strong>E-post:</strong> ${email}</p>
          ${subject ? `<p><strong>Ämne:</strong> ${subject}</p>` : ''}
          
          <h3>Meddelande:</h3>
          <p>${message.replace(/\n/g, '<br>')}</p>
          
          <hr>
          <p><em>Skickat från Servicebok app</em></p>
        `,
      });

      console.log("Email sent successfully:", emailResponse);

      // Send notification to ntfy (with error handling for quota limits)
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
          const errorText = await ntfyResponse.text();
          console.error('Failed to send ntfy notification:', errorText);
          // Don't fail the whole request if ntfy fails
        } else {
          console.log('Ntfy notification sent successfully');
        }
      } catch (error) {
        console.error('Error sending ntfy notification:', error);
        // Don't fail the whole request if ntfy fails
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