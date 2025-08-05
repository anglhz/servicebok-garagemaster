-- Enhanced authentication security settings and monitoring

-- Enable email confirmations and set OTP expiry to 24 hours
-- Note: These settings would typically be configured in the Supabase dashboard
-- under Authentication > Settings, but we can create a function to track them

-- Create a security settings table to track security preferences
CREATE TABLE IF NOT EXISTS public.security_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_name TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for security settings
ALTER TABLE public.security_settings ENABLE ROW LEVEL SECURITY;

-- Only allow reading security settings (no public write access)
CREATE POLICY "Allow reading security settings" 
ON public.security_settings 
FOR SELECT 
USING (true);

-- Insert recommended security settings
INSERT INTO public.security_settings (setting_name, setting_value, description) VALUES
('otp_expiry_seconds', '86400', 'OTP tokens expire after 24 hours'),
('max_password_length', '128', 'Maximum password length for security'),
('min_password_length', '8', 'Minimum password length requirement'),
('require_password_complexity', 'true', 'Require uppercase, lowercase, number and special character'),
('rate_limit_auth_attempts', '5', 'Maximum authentication attempts per 15 minutes'),
('enable_email_confirmations', 'true', 'Require email confirmation for new accounts'),
('session_timeout_hours', '24', 'Session timeout in hours')
ON CONFLICT (setting_name) DO UPDATE SET
  setting_value = EXCLUDED.setting_value,
  updated_at = now();

-- Create audit log table for security monitoring
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  success BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for audit logs
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Users can only see their own audit logs
CREATE POLICY "Users can view their own audit logs" 
ON public.audit_logs 
FOR SELECT 
USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_success ON public.audit_logs(success);

-- Create function to log security events
CREATE OR REPLACE FUNCTION public.log_security_event(
  p_action TEXT,
  p_resource_type TEXT DEFAULT NULL,
  p_resource_id TEXT DEFAULT NULL,
  p_details JSONB DEFAULT NULL,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_success BOOLEAN DEFAULT true
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  log_id UUID;
BEGIN
  INSERT INTO public.audit_logs (
    user_id,
    action,
    resource_type,
    resource_id,
    details,
    ip_address,
    user_agent,
    success
  ) VALUES (
    auth.uid(),
    p_action,
    p_resource_type,
    p_resource_id,
    p_details,
    p_ip_address,
    p_user_agent,
    p_success
  ) RETURNING id INTO log_id;
  
  RETURN log_id;
END;
$function$;

-- Create function to get failed login attempts
CREATE OR REPLACE FUNCTION public.get_failed_login_attempts(
  p_user_email TEXT,
  p_time_window_minutes INTEGER DEFAULT 60
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  attempt_count INTEGER;
BEGIN
  SELECT COUNT(*)
  INTO attempt_count
  FROM public.audit_logs
  WHERE action = 'auth_failure'
    AND details->>'email' = p_user_email
    AND success = false
    AND created_at > (now() - INTERVAL '1 minute' * p_time_window_minutes);
    
  RETURN COALESCE(attempt_count, 0);
END;
$function$;

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_security_settings_updated_at
  BEFORE UPDATE ON public.security_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();