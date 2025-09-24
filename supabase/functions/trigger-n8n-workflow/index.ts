import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('N8N workflow trigger started');
    
    const { registrationNumber, vehicleData, dryRun } = await req.json();
    
    if (!registrationNumber) {
      throw new Error('Registration number is required');
    }

    const n8nWebhookUrl = Deno.env.get('N8N_WEBHOOK_URL');
    
    if (!n8nWebhookUrl) {
      const errorMsg = 'N8N_WEBHOOK_URL secret not configured or empty';
      console.error(errorMsg);
      return new Response(
        JSON.stringify({ 
          error: errorMsg,
          success: false,
          diagnostics: { secretMissing: true }
        }),
        { 
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Extract hostname for logging (don't log full URL for security)
    const webhookUrl = new URL(n8nWebhookUrl);
    const hostname = webhookUrl.hostname;
    console.log(`N8N webhook hostname: ${hostname}`);
    console.log(`Triggering N8N workflow for registration: ${registrationNumber}`);

    // Support dry run mode for diagnostics
    if (dryRun) {
      return new Response(
        JSON.stringify({ 
          success: true,
          dryRun: true,
          message: 'Dry run - webhook not called',
          diagnostics: {
            webhookHostname: hostname,
            secretConfigured: true,
            registrationNumber
          }
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Prepare data for N8N workflow
    const webhookData = {
      registrationNumber,
      vehicleData,
      timestamp: new Date().toISOString(),
      source: 'vehicle-service-app'
    };

    // Call N8N webhook with timeout and retry
    let lastError;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`N8N webhook attempt ${attempt}/2`);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

        const response = await fetch(n8nWebhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(webhookData),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        // Log response details for debugging
        console.log(`N8N response: ${response.status} ${response.statusText}`);

        if (!response.ok) {
          // Get response body for non-OK responses (limit to 1KB for logging)
          const responseText = await response.text();
          const truncatedBody = responseText.length > 1024 ? 
            responseText.substring(0, 1024) + '...[truncated]' : responseText;
          
          const errorDetails = {
            status: response.status,
            statusText: response.statusText,
            responseBody: truncatedBody,
            webhookHostname: hostname,
            attempt: attempt
          };
          
          console.error('N8N webhook non-OK response:', errorDetails);
          
          return new Response(
            JSON.stringify({ 
              error: `N8N webhook failed: ${response.status} ${response.statusText}`,
              success: false,
              diagnostics: errorDetails
            }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        console.log('N8N workflow triggered successfully');

        return new Response(
          JSON.stringify({ 
            success: true, 
            message: 'N8N workflow triggered successfully',
            registrationNumber,
            diagnostics: {
              webhookHostname: hostname,
              responseStatus: response.status,
              attempt: attempt
            }
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );

      } catch (fetchError) {
        lastError = fetchError;
        const errorMessage = fetchError instanceof Error ? fetchError.message : 'Unknown fetch error';
        console.error(`N8N webhook attempt ${attempt} failed:`, errorMessage);
        
        // If this is the last attempt, return the error
        if (attempt === 2) {
          return new Response(
            JSON.stringify({ 
              error: `N8N webhook network error: ${errorMessage}`,
              success: false,
              diagnostics: {
                networkError: true,
                errorMessage,
                webhookHostname: hostname,
                maxAttemptsReached: true
              }
            }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }
        
        // Wait 2 seconds before retry
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    // This should never be reached due to the logic above, but added for TypeScript
    return new Response(
      JSON.stringify({ 
        error: 'Unexpected error: max attempts reached without proper error handling',
        success: false,
        diagnostics: {
          unexpectedError: true,
          maxAttemptsReached: true
        }
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error triggering N8N workflow:', error);
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        success: false,
        diagnostics: {
          generalError: true,
          errorMessage
        }
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
};

serve(handler);