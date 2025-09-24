// Rate limiting utilities
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export class RateLimiter {
  private maxAttempts: number;
  private windowMs: number;

  constructor(maxAttempts: number, windowMs: number) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
  }

  isRateLimited(identifier: string): boolean {
    const now = Date.now();
    const entry = rateLimitStore.get(identifier);

    if (!entry || now > entry.resetTime) {
      // Reset or create new entry
      rateLimitStore.set(identifier, {
        count: 1,
        resetTime: now + this.windowMs
      });
      return false;
    }

    if (entry.count >= this.maxAttempts) {
      return true;
    }

    // Increment count
    entry.count++;
    rateLimitStore.set(identifier, entry);
    return false;
  }

  getRemainingTime(identifier: string): number {
    const entry = rateLimitStore.get(identifier);
    if (!entry) return 0;
    
    const now = Date.now();
    return Math.max(0, entry.resetTime - now);
  }

  reset(identifier: string): void {
    rateLimitStore.delete(identifier);
  }
}

// Create rate limiters for different actions (client-side fallback only)
// NOTE: These are fallback only - server-side rate limiting should be primary
export const authRateLimiter = new RateLimiter(5, 15 * 60 * 1000); // 5 attempts per 15 minutes
export const generalRateLimiter = new RateLimiter(10, 60 * 1000); // 10 attempts per minute

// Session security enhancements
export const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const MAX_CONCURRENT_SESSIONS = 3;

// Enhanced security monitoring
export const detectSuspiciousActivity = (events: SecurityEvent[]): boolean => {
  const recentWindow = 5 * 60 * 1000; // 5 minutes
  const now = Date.now();
  
  // Check for rapid failed login attempts
  const recentFailures = events.filter(
    event => 
      event.type === 'auth_failure' && 
      (now - event.timestamp) < recentWindow
  );
  
  if (recentFailures.length >= 5) {
    return true;
  }
  
  // Check for multiple rate limit violations
  const rateLimitViolations = events.filter(
    event => 
      event.type === 'rate_limit_exceeded' && 
      (now - event.timestamp) < recentWindow
  );
  
  if (rateLimitViolations.length >= 3) {
    return true;
  }
  
  return false;
};

// Enhanced password validation
export const validatePasswordStrength = (password: string): { 
  isValid: boolean; 
  score: number; 
  feedback: string[] 
} => {
  const feedback: string[] = [];
  let score = 0;
  
  if (password.length < 8) {
    feedback.push('Lösenordet måste vara minst 8 tecken långt');
  } else {
    score += 1;
  }
  
  if (!/[A-Z]/.test(password)) {
    feedback.push('Lösenordet måste innehålla minst en stor bokstav');
  } else {
    score += 1;
  }
  
  if (!/[a-z]/.test(password)) {
    feedback.push('Lösenordet måste innehålla minst en liten bokstav');
  } else {
    score += 1;
  }
  
  if (!/\d/.test(password)) {
    feedback.push('Lösenordet måste innehålla minst en siffra');
  } else {
    score += 1;
  }
  
  if (!/[@$!%*?&]/.test(password)) {
    feedback.push('Lösenordet måste innehålla minst ett specialtecken (@$!%*?&)');
  } else {
    score += 1;
  }
  
  // Check for common patterns
  if (password.toLowerCase().includes('password') || 
      password.toLowerCase().includes('123456') ||
      password.toLowerCase().includes('qwerty')) {
    feedback.push('Undvik vanliga lösenordsmönster');
    score = Math.max(0, score - 2);
  }
  
  return {
    isValid: score >= 5 && feedback.length === 0,
    score: Math.min(5, score),
    feedback
  };
};

// Security monitoring and logging
export interface SecurityEvent {
  type: 'auth_failure' | 'rate_limit_exceeded' | 'suspicious_activity' | 'auth_success';
  identifier: string;
  timestamp: number;
  details?: Record<string, any>;
  userAgent?: string;
  ip?: string;
}

class SecurityMonitor {
  private events: SecurityEvent[] = [];
  private maxEvents = 1000; // Keep last 1000 events in memory

  logEvent(event: Omit<SecurityEvent, 'timestamp'>): void {
    const securityEvent: SecurityEvent = {
      ...event,
      timestamp: Date.now(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'unknown',
    };

    this.events.push(securityEvent);

    // Keep only the most recent events
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(-this.maxEvents);
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.warn('🔒 Security Event:', securityEvent);
    }

    // In production, you would send this to your monitoring service
    this.sendToMonitoringService(securityEvent);
  }

  getEvents(type?: SecurityEvent['type']): SecurityEvent[] {
    if (type) {
      return this.events.filter(event => event.type === type);
    }
    return [...this.events];
  }

  getFailedAttempts(identifier: string, timeWindowMs: number = 60 * 60 * 1000): number {
    const cutoff = Date.now() - timeWindowMs;
    return this.events.filter(
      event => 
        event.identifier === identifier && 
        event.type === 'auth_failure' && 
        event.timestamp > cutoff
    ).length;
  }

  private sendToMonitoringService(event: SecurityEvent): void {
    // In a production environment, you would send this to your monitoring service
    // For now, we'll just store it locally
    try {
      const existingEvents = JSON.parse(localStorage.getItem('security_events') || '[]');
      existingEvents.push(event);
      
      // Keep only last 100 events in localStorage
      const recentEvents = existingEvents.slice(-100);
      localStorage.setItem('security_events', JSON.stringify(recentEvents));
    } catch (error) {
      // Silently fail if localStorage is not available
    }
  }
}

export const securityMonitor = new SecurityMonitor();

// Auth state cleanup utility
export const cleanupAuthState = (): void => {
  try {
    // Clear all Supabase auth-related items from localStorage
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('supabase.auth.') || key.includes('sb-')) {
        localStorage.removeItem(key);
      }
    });

    // Clear from sessionStorage if available
    if (typeof sessionStorage !== 'undefined') {
      Object.keys(sessionStorage).forEach((key) => {
        if (key.startsWith('supabase.auth.') || key.includes('sb-')) {
          sessionStorage.removeItem(key);
        }
      });
    }
  } catch (error) {
    // Silently handle cases where storage is not available
    console.warn('Could not cleanup auth state:', error);
  }
};

// Generic error messages to prevent information leakage
export const getGenericErrorMessage = (errorType: 'auth' | 'validation' | 'network' | 'unknown'): string => {
  const messages = {
    auth: 'Inloggning misslyckades. Kontrollera dina uppgifter och försök igen.',
    validation: 'Ogiltiga uppgifter. Kontrollera att alla fält är korrekt ifyllda.',
    network: 'Ett nätverksfel inträffade. Försök igen senare.',
    unknown: 'Ett oväntat fel inträffade. Försök igen senare.',
  };
  
  return messages[errorType];
};

// Secure error logging (strips sensitive information)
export const logSecureError = (error: any, context: string): void => {
  // Create a safe error object without sensitive data
  const safeError = {
    message: error?.message || 'Unknown error',
    name: error?.name || 'Error',
    context,
    timestamp: new Date().toISOString(),
    // Don't log full stack traces in production
    ...(process.env.NODE_ENV === 'development' && { stack: error?.stack }),
  };

  if (process.env.NODE_ENV === 'development') {
    console.error('🔴 Secure Error Log:', safeError);
  }

  // In production, send to error monitoring service
  // sendToErrorMonitoring(safeError);
};

// Content Security Policy setup (for reference - would be implemented at build level)
export const getCSPDirectives = () => ({
  "default-src": ["'self'"],
  "script-src": ["'self'", "'unsafe-inline'"], // Note: unsafe-inline should be avoided in production
  "style-src": ["'self'", "'unsafe-inline'", "https:"],
  "img-src": ["'self'", "data:", "https:"],
  "font-src": ["'self'", "https:"],
  "connect-src": ["'self'", "https://befukejwmhzglkjswnts.supabase.co"],
  "frame-src": ["'none'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
});
