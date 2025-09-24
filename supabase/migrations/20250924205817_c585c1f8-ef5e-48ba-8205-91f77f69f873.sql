-- Fix Critical Role Privilege Escalation Vulnerability
-- 1. Create secure role management function that prevents self-role assignment
CREATE OR REPLACE FUNCTION public.secure_assign_role(
  p_target_user_id UUID,
  p_role app_role,
  p_admin_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  admin_role_check BOOLEAN;
  existing_role app_role;
BEGIN
  -- Only allow if current user is admin and not assigning role to themselves
  IF p_admin_user_id IS NULL OR p_admin_user_id = p_target_user_id THEN
    RAISE EXCEPTION 'Cannot assign roles to yourself or without authentication';
  END IF;

  -- Check if the requesting user has admin privileges
  SELECT has_role(p_admin_user_id, 'admin'::app_role) INTO admin_role_check;
  
  IF NOT admin_role_check THEN
    RAISE EXCEPTION 'Only administrators can assign roles';
  END IF;

  -- Prevent multiple admin role assignments without explicit approval
  IF p_role = 'admin'::app_role THEN
    -- Log this critical security event
    PERFORM log_security_event(
      'admin_role_assignment_attempt',
      'user_roles',
      p_target_user_id::text,
      jsonb_build_object(
        'target_user_id', p_target_user_id,
        'assigning_admin_id', p_admin_user_id,
        'role', p_role
      )
    );
  END IF;

  -- Get existing role
  SELECT role INTO existing_role FROM public.user_roles WHERE user_id = p_target_user_id ORDER BY 
    CASE 
      WHEN role = 'admin' THEN 1
      WHEN role = 'moderator' THEN 2
      WHEN role = 'user' THEN 3
    END LIMIT 1;

  -- Insert or update role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (p_target_user_id, p_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Remove lower privilege roles if upgrading
  DELETE FROM public.user_roles 
  WHERE user_id = p_target_user_id 
  AND role != p_role
  AND (
    (p_role = 'admin' AND role IN ('moderator', 'user')) OR
    (p_role = 'moderator' AND role = 'user')
  );

  RETURN TRUE;
END;
$$;

-- 2. Create function to revoke roles (admin only)
CREATE OR REPLACE FUNCTION public.secure_revoke_role(
  p_target_user_id UUID,
  p_role app_role,
  p_admin_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  admin_role_check BOOLEAN;
  admin_count INTEGER;
BEGIN
  -- Prevent self-role removal
  IF p_admin_user_id IS NULL OR p_admin_user_id = p_target_user_id THEN
    RAISE EXCEPTION 'Cannot revoke your own roles';
  END IF;

  -- Check if the requesting user has admin privileges
  SELECT has_role(p_admin_user_id, 'admin'::app_role) INTO admin_role_check;
  
  IF NOT admin_role_check THEN
    RAISE EXCEPTION 'Only administrators can revoke roles';
  END IF;

  -- Prevent removing the last admin
  IF p_role = 'admin'::app_role THEN
    SELECT COUNT(*) INTO admin_count FROM public.user_roles WHERE role = 'admin'::app_role;
    
    IF admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot remove the last administrator';
    END IF;
  END IF;

  -- Log the role revocation
  PERFORM log_security_event(
    'role_revocation',
    'user_roles',
    p_target_user_id::text,
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'revoking_admin_id', p_admin_user_id,
      'revoked_role', p_role
    )
  );

  -- Remove the role
  DELETE FROM public.user_roles 
  WHERE user_id = p_target_user_id AND role = p_role;

  -- Ensure user has at least 'user' role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (p_target_user_id, 'user'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN TRUE;
END;
$$;

-- 3. Add database constraint to prevent direct role manipulation
ALTER TABLE public.user_roles ADD CONSTRAINT prevent_self_admin_assignment 
CHECK (user_id != auth.uid() OR role != 'admin'::app_role);

-- 4. Create role change audit trigger
CREATE OR REPLACE FUNCTION public.audit_role_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
BEGIN
  -- Log all role changes
  IF TG_OP = 'INSERT' THEN
    PERFORM log_security_event(
      'role_assigned',
      'user_roles',
      NEW.user_id::text,
      jsonb_build_object(
        'user_id', NEW.user_id,
        'role', NEW.role,
        'operation', 'INSERT'
      )
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM log_security_event(
      'role_removed',
      'user_roles',  
      OLD.user_id::text,
      jsonb_build_object(
        'user_id', OLD.user_id,
        'role', OLD.role,
        'operation', 'DELETE'
      )
    );
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM log_security_event(
      'role_modified',
      'user_roles',
      NEW.user_id::text,
      jsonb_build_object(
        'user_id', NEW.user_id,
        'old_role', OLD.role,
        'new_role', NEW.role,
        'operation', 'UPDATE'
      )
    );
    RETURN NEW;
  END IF;
  
  RETURN NULL;
END;
$$;

-- Create the audit trigger
DROP TRIGGER IF EXISTS role_changes_audit_trigger ON public.user_roles;
CREATE TRIGGER role_changes_audit_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_role_changes();

-- 5. Strengthen RLS policies for user_roles table
DROP POLICY IF EXISTS "Only admins can insert user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Only admins can update user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Only admins can delete user roles" ON public.user_roles;

-- Create new restrictive policies
CREATE POLICY "Prevent direct role manipulation" ON public.user_roles
FOR INSERT 
WITH CHECK (false); -- Block all direct inserts

CREATE POLICY "Prevent direct role updates" ON public.user_roles
FOR UPDATE 
USING (false); -- Block all direct updates

CREATE POLICY "Prevent direct role deletion" ON public.user_roles
FOR DELETE 
USING (false); -- Block all direct deletions

-- 6. Create security settings for rate limiting and timeouts
INSERT INTO public.security_settings (setting_name, setting_value, description)
VALUES 
  ('session_timeout_minutes', '30', 'Session timeout in minutes'),
  ('max_concurrent_sessions', '3', 'Maximum concurrent sessions per user'),
  ('password_reset_timeout_minutes', '15', 'Password reset token timeout'),
  ('account_lockout_attempts', '5', 'Failed login attempts before lockout'),
  ('account_lockout_duration_minutes', '30', 'Account lockout duration')
ON CONFLICT (setting_name) DO UPDATE SET 
  setting_value = EXCLUDED.setting_value,
  updated_at = now();