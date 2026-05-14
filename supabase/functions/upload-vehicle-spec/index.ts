import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-n8n-secret',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const n8nSharedSecret = Deno.env.get('N8N_SHARED_SECRET');

    const authHeader = req.headers.get('Authorization');
    const n8nSecretHeader = req.headers.get('x-n8n-secret');

    const isN8nAuthorized =
      !!n8nSharedSecret && !!n8nSecretHeader && n8nSecretHeader === n8nSharedSecret;

    let authedUserId: string | null = null;

    if (!isN8nAuthorized) {
      // Fall back to user JWT auth
      if (!authHeader?.startsWith('Bearer ')) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const token = authHeader.replace('Bearer ', '');
      const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
      if (claimsError || !claimsData?.claims) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      authedUserId = claimsData.claims.sub;
    }

    const { registrationNumber, specData } = await req.json();

    if (!registrationNumber || typeof registrationNumber !== 'string') {
      return new Response(JSON.stringify({ error: 'registrationNumber is required and must be a string' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!specData || typeof specData !== 'object' || Array.isArray(specData)) {
      return new Response(JSON.stringify({ error: 'specData is required and must be an object' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Service-role client used for storage and (in n8n mode) vehicle lookup
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Verify vehicle exists; in user mode also verify ownership
    if (isN8nAuthorized) {
      const { data: vehicle, error: vehicleError } = await supabase
        .from('vehicles')
        .select('id')
        .eq('registration_number', registrationNumber)
        .limit(1)
        .maybeSingle();

      if (vehicleError || !vehicle) {
        return new Response(JSON.stringify({ error: 'Vehicle not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    } else {
      const { data: vehicle, error: vehicleError } = await supabase
        .from('vehicles')
        .select('id')
        .eq('registration_number', registrationNumber)
        .eq('user_id', authedUserId!)
        .maybeSingle();

      if (vehicleError || !vehicle) {
        return new Response(JSON.stringify({ error: 'Vehicle not found or access denied' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const filePath = `${registrationNumber}.json`;
    const fileContent = JSON.stringify(specData, null, 2);

    const { error } = await supabase.storage
      .from('vehicle-specs')
      .upload(filePath, new Blob([fileContent], { type: 'application/json' }), {
        upsert: true,
        contentType: 'application/json',
      });

    if (error) {
      console.error('Storage upload error:', error);
      return new Response(JSON.stringify({ error: 'Failed to upload spec data' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Uploaded vehicle spec for ${registrationNumber}`);

    return new Response(JSON.stringify({ success: true, message: `Spec uploaded for ${registrationNumber}` }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
