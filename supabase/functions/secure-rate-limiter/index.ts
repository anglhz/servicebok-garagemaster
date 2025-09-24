import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface RateLimitRequest {
  identifier: string;
  action: string;
  maxAttempts?: number;
  windowMs?: number;
}

interface RateLimitResponse {
  allowed: boolean;
  remainingAttempts?: number;
  resetTime?: number;
  rateLimited: boolean;
}

// In-memory rate limiting store (in production, use Redis or similar)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// Clean up expired entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}, 60000); // Clean up every minute

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get the authorization header and verify JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify the JWT token
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const requestData: RateLimitRequest = await req.json();
    const { identifier, action, maxAttempts = 10, windowMs = 60000 } = requestData;

    if (!identifier || !action) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create rate limit key combining user, identifier, and action
    const rateLimitKey = `${user.id}:${identifier}:${action}`;
    const now = Date.now();

    // Get or create rate limit entry
    let entry = rateLimitStore.get(rateLimitKey);
    
    if (!entry || now > entry.resetTime) {
      // Create new entry or reset expired one
      entry = {
        count: 1,
        resetTime: now + windowMs
      };
      rateLimitStore.set(rateLimitKey, entry);
      
      // Log successful action
      await supabase.rpc('log_security_event', {
        p_action: `rate_limit_check_${action}`,
        p_resource_type: 'rate_limiter',
        p_resource_id: identifier,
        p_details: {
          action,
          identifier,
          remainingAttempts: maxAttempts - 1,
          userId: user.id
        },
        p_success: true
      });

      const response: RateLimitResponse = {
        allowed: true,
        remainingAttempts: maxAttempts - 1,
        resetTime: entry.resetTime,
        rateLimited: false
      };

      return new Response(JSON.stringify(response), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if rate limited
    if (entry.count >= maxAttempts) {
      // Log rate limit exceeded
      await supabase.rpc('log_security_event', {
        p_action: 'rate_limit_exceeded',
        p_resource_type: 'rate_limiter',
        p_resource_id: identifier,
        p_details: {
          action,
          identifier,
          attempts: entry.count,
          maxAttempts,
          userId: user.id
        },
        p_success: false
      });

      const response: RateLimitResponse = {
        allowed: false,
        remainingAttempts: 0,
        resetTime: entry.resetTime,
        rateLimited: true
      };

      return new Response(JSON.stringify(response), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Increment count
    entry.count++;
    rateLimitStore.set(rateLimitKey, entry);

    // Log successful check
    await supabase.rpc('log_security_event', {
      p_action: `rate_limit_check_${action}`,
      p_resource_type: 'rate_limiter',
      p_resource_id: identifier,
      p_details: {
        action,
        identifier,
        remainingAttempts: maxAttempts - entry.count,
        userId: user.id
      },
      p_success: true
    });

    const response: RateLimitResponse = {
      allowed: true,
      remainingAttempts: maxAttempts - entry.count,
      resetTime: entry.resetTime,
      rateLimited: false
    };

    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error in secure-rate-limiter function:', error);
    
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      message: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
};

serve(handler);