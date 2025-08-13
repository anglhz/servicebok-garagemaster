-- Fix Audit Log Security (CRITICAL)
-- Add INSERT policy to restrict audit log creation to system functions only
CREATE POLICY "Only system functions can insert audit logs" 
ON public.audit_logs 
FOR INSERT 
WITH CHECK (false); -- This blocks all direct inserts, only functions with SECURITY DEFINER can bypass RLS

-- Add UPDATE policy to prevent unauthorized modifications
CREATE POLICY "No one can update audit logs" 
ON public.audit_logs 
FOR UPDATE 
USING (false); -- Audit logs should be immutable once created

-- Add DELETE policy to prevent unauthorized deletions
CREATE POLICY "Only admins can delete audit logs" 
ON public.audit_logs 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Fix User Profile Security
-- Add DELETE policy allowing users to delete their own profiles
CREATE POLICY "Users can delete their own profile" 
ON public.profiles 
FOR DELETE 
USING (auth.uid() = id);

-- Update the log_security_event function to be able to insert despite RLS
-- The function already has SECURITY DEFINER which allows it to bypass RLS policies
-- This ensures audit logs can only be created through the controlled function interface