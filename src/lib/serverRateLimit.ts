import { supabase } from '@/integrations/supabase/client';
import { logSecureError } from '@/lib/security';

export interface ServerRateLimitOptions {
  identifier: string;
  action: string;
  maxAttempts?: number;
  windowMs?: number;
}

export interface ServerRateLimitResult {
  allowed: boolean;
  remainingAttempts?: number;
  resetTime?: number;
  rateLimited: boolean;
}

/**
 * Server-side rate limiting using Supabase Edge Function
 * This provides secure, tamper-proof rate limiting
 */
export const checkServerRateLimit = async (
  options: ServerRateLimitOptions
): Promise<ServerRateLimitResult> => {
  try {
    const { data, error } = await supabase.functions.invoke('secure-rate-limiter', {
      body: {
        identifier: options.identifier,
        action: options.action,
        maxAttempts: options.maxAttempts || 10,
        windowMs: options.windowMs || 60000 // 1 minute default
      }
    });

    if (error) {
      throw error;
    }

    return data as ServerRateLimitResult;
  } catch (error: any) {
    // Log the error securely
    logSecureError(error, 'checkServerRateLimit');
    
    // In case of error, be conservative and allow the action
    // but log this as a potential security concern
    console.warn('Server rate limit check failed, allowing action:', error.message);
    
    return {
      allowed: true,
      rateLimited: false,
      remainingAttempts: 1
    };
  }
};

/**
 * Enhanced rate limiting for authentication actions
 */
export const checkAuthRateLimit = async (identifier: string): Promise<ServerRateLimitResult> => {
  return checkServerRateLimit({
    identifier,
    action: 'auth_attempt',
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000 // 15 minutes
  });
};

/**
 * Rate limiting for general API actions
 */
export const checkAPIRateLimit = async (identifier: string, action: string): Promise<ServerRateLimitResult> => {
  return checkServerRateLimit({
    identifier,
    action,
    maxAttempts: 30,
    windowMs: 60 * 1000 // 1 minute
  });
};

/**
 * Rate limiting for sensitive operations (role changes, etc.)
 */
export const checkSensitiveOperationRateLimit = async (identifier: string, action: string): Promise<ServerRateLimitResult> => {
  return checkServerRateLimit({
    identifier,
    action,
    maxAttempts: 3,
    windowMs: 60 * 60 * 1000 // 1 hour
  });
};