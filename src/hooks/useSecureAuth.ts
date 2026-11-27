import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User, Session } from '@supabase/supabase-js';
import { authRateLimiter, securityMonitor, cleanupAuthState, getGenericErrorMessage, logSecureError } from '@/lib/security';
import { authSchema } from '@/lib/validation';
import { useToast } from '@/hooks/use-toast';
import { z } from 'zod';

export const useSecureAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const { toast } = useToast();

  // Initialize auth state
  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        // Log security events
        if (event === 'SIGNED_IN' && session?.user) {
          securityMonitor.logEvent({
            type: 'auth_success',
            identifier: session.user.email || 'unknown',
            details: { event }
          });
        }
        
        if (event === 'SIGNED_OUT') {
          // Clean up auth state on sign out
          setTimeout(() => {
            cleanupAuthState();
          }, 100);
        }
        
        setLoading(false);
        setIsInitialized(true);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        logSecureError(error, 'getSession');
      }
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      setIsInitialized(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const identifier = email.toLowerCase();
    
    // Check rate limiting
    if (authRateLimiter.isRateLimited(identifier)) {
      const remainingTime = Math.ceil(authRateLimiter.getRemainingTime(identifier) / 1000);
      securityMonitor.logEvent({
        type: 'rate_limit_exceeded',
        identifier,
        details: { action: 'signIn', remainingTime }
      });
      
      toast({
        title: "För många försök",
        description: `Vänta ${Math.ceil(remainingTime / 60)} minuter innan du försöker igen.`,
        variant: "destructive",
      });
      return { success: false, error: 'Rate limited' };
    }

    // Validate input
    try {
      authSchema.signIn.parse({ email, password });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessage = error.issues[0]?.message || 'Ogiltiga inloggningsuppgifter';
        toast({
          title: "Validering misslyckades",
          description: errorMessage,
          variant: "destructive",
        });
        return { success: false, error: 'Validation failed' };
      }
    }

    setLoading(true);
    
    try {
      // Clean up any existing auth state
      cleanupAuthState();
      
      // Attempt global sign out first
      try {
        await supabase.auth.signOut({ scope: 'global' });
      } catch (err) {
        // Continue even if this fails
      }
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email: identifier,
        password,
      });

      if (error) {
        securityMonitor.logEvent({
          type: 'auth_failure',
          identifier,
          details: { 
            error: error.message,
            action: 'signIn'
          }
        });
        
        toast({
          title: "Inloggning misslyckades",
          description: getGenericErrorMessage('auth'),
          variant: "destructive",
        });
        
        return { success: false, error: error.message };
      }

      if (data.user) {
        // Reset rate limiter on successful auth
        authRateLimiter.reset(identifier);
        
        toast({
          title: "Välkommen tillbaka!",
          description: "Du är nu inloggad",
        });
        
        // Force page reload for clean state
        setTimeout(() => {
          window.location.href = '/garage';
        }, 500);
        
        return { success: true, user: data.user };
      }
      
      return { success: false, error: 'Unknown error' };
    } catch (error) {
      logSecureError(error, 'signIn');
      securityMonitor.logEvent({
        type: 'auth_failure',
        identifier,
        details: { 
          error: 'Network or unexpected error',
          action: 'signIn'
        }
      });
      
      toast({
        title: "Inloggning misslyckades",
        description: getGenericErrorMessage('network'),
        variant: "destructive",
      });
      
      return { success: false, error: 'Network error' };
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const signUp = useCallback(async (email: string, password: string) => {
    const identifier = email.toLowerCase();
    
    // Check rate limiting
    if (authRateLimiter.isRateLimited(identifier)) {
      const remainingTime = Math.ceil(authRateLimiter.getRemainingTime(identifier) / 1000);
      securityMonitor.logEvent({
        type: 'rate_limit_exceeded',
        identifier,
        details: { action: 'signUp', remainingTime }
      });
      
      toast({
        title: "För många försök",
        description: `Vänta ${Math.ceil(remainingTime / 60)} minuter innan du försöker igen.`,
        variant: "destructive",
      });
      return { success: false, error: 'Rate limited' };
    }

    // Validate input
    try {
      authSchema.signUp.parse({ email, password });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessage = error.issues[0]?.message || 'Ogiltiga registreringsuppgifter';
        toast({
          title: "Validering misslyckades",
          description: errorMessage,
          variant: "destructive",
        });
        return { success: false, error: 'Validation failed' };
      }
    }

    setLoading(true);
    
    try {
      // Clean up any existing auth state
      cleanupAuthState();
      
      const { data, error } = await supabase.auth.signUp({
        email: identifier,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/garage`
        }
      });

      if (error) {
        securityMonitor.logEvent({
          type: 'auth_failure',
          identifier,
          details: { 
            error: error.message,
            action: 'signUp'
          }
        });
        
        toast({
          title: "Registrering misslyckades",
          description: getGenericErrorMessage('auth'),
          variant: "destructive",
        });
        
        return { success: false, error: error.message };
      }

      if (data.user) {
        // Reset rate limiter on successful registration
        authRateLimiter.reset(identifier);
        
        toast({
          title: "Konto skapat!",
          description: "Kontrollera din email för att bekräfta ditt konto",
        });
        
        return { success: true, user: data.user };
      }
      
      return { success: false, error: 'Unknown error' };
    } catch (error) {
      logSecureError(error, 'signUp');
      securityMonitor.logEvent({
        type: 'auth_failure',
        identifier,
        details: { 
          error: 'Network or unexpected error',
          action: 'signUp'
        }
      });
      
      toast({
        title: "Registrering misslyckades",
        description: getGenericErrorMessage('network'),
        variant: "destructive",
      });
      
      return { success: false, error: 'Network error' };
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const signInWithGoogle = useCallback(async () => {
    setLoading(true);
    
    try {
      securityMonitor.logEvent({
        type: 'auth_success',
        identifier: 'google_oauth_attempt',
        details: { action: 'signInWithGoogle' }
      });

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/garage`
        }
      });

      if (error) {
        securityMonitor.logEvent({
          type: 'auth_failure',
          identifier: 'google_oauth',
          details: { 
            error: error.message,
            action: 'signInWithGoogle'
          }
        });
        
        toast({
          title: "Google-inloggning misslyckades",
          description: getGenericErrorMessage('auth'),
          variant: "destructive",
        });
        
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      logSecureError(error, 'signInWithGoogle');
      securityMonitor.logEvent({
        type: 'auth_failure',
        identifier: 'google_oauth',
        details: { 
          error: 'Network or unexpected error',
          action: 'signInWithGoogle'
        }
      });
      
      toast({
        title: "Google-inloggning misslyckades",
        description: getGenericErrorMessage('network'),
        variant: "destructive",
      });
      
      return { success: false, error: 'Network error' };
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const signOut = useCallback(async () => {
    setLoading(true);
    
    try {
      // Clean up auth state first
      cleanupAuthState();
      sessionStorage.removeItem('servicebok_demo');
      
      // Attempt global sign out
      try {
        await supabase.auth.signOut({ scope: 'global' });
      } catch (err) {
        // Continue even if this fails
        logSecureError(err, 'signOut');
      }
      
      toast({
        title: "Utloggad",
        description: "Du har loggats ut framgångsrikt",
      });
      
      // Force page reload for clean state
      setTimeout(() => {
        window.location.href = '/login';
      }, 500);
      
      return { success: true };
    } catch (error) {
      logSecureError(error, 'signOut');
      
      toast({
        title: "Utloggning misslyckades",
        description: "Ett fel inträffade vid utloggning",
        variant: "destructive",
      });
      
      return { success: false, error: 'Logout failed' };
    } finally {
      setLoading(false);
    }
  }, [toast]);

  return {
    user,
    session,
    loading,
    isInitialized,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
  };
};