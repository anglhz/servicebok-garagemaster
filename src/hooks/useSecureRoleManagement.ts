import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useUserRole, UserRole } from '@/hooks/useUserRole';
import { securityMonitor, logSecureError, authRateLimiter } from '@/lib/security';

export interface RoleManagementResult {
  success: boolean;
  error?: string;
}

export const useSecureRoleManagement = () => {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { isAdmin } = useUserRole();

  const assignRole = useCallback(async (
    targetUserId: string, 
    role: UserRole
  ): Promise<RoleManagementResult> => {
    if (!isAdmin) {
      const error = 'Only administrators can assign roles';
      toast({
        title: "Åtkomst nekad",
        description: error,
        variant: "destructive"
      });
      
      securityMonitor.logEvent({
        type: 'suspicious_activity',
        identifier: 'unauthorized_role_assignment_attempt',
        details: { targetUserId, role }
      });
      
      return { success: false, error };
    }

    // Check rate limiting
    const rateLimitKey = `role_assignment_${targetUserId}`;
    if (authRateLimiter.isRateLimited(rateLimitKey)) {
      const error = 'Too many role assignment attempts. Please wait before trying again.';
      toast({
        title: "Rate limit exceeded",
        description: error,
        variant: "destructive"
      });
      
      securityMonitor.logEvent({
        type: 'rate_limit_exceeded',
        identifier: rateLimitKey,
        details: { targetUserId, role }
      });
      
      return { success: false, error };
    }

    setLoading(true);
    
    try {
      // Use the secure database function instead of direct table manipulation
      const { data, error } = await supabase.rpc('secure_assign_role', {
        p_target_user_id: targetUserId,
        p_role: role
      });

      if (error) {
        throw error;
      }

      toast({
        title: "Roll tilldelad",
        description: `Användarens roll har uppdaterats till ${role}`,
        variant: "default"
      });

      securityMonitor.logEvent({
        type: 'auth_success',
        identifier: 'role_assignment_success',
        details: { targetUserId, role }
      });

      return { success: true };
    } catch (error: any) {
      const errorMessage = error.message || 'Ett fel inträffade vid rolltilldelning';
      
      logSecureError(error, 'useSecureRoleManagement:assignRole');
      
      toast({
        title: "Fel vid rolltilldelning",
        description: errorMessage,
        variant: "destructive"
      });

      securityMonitor.logEvent({
        type: 'suspicious_activity',
        identifier: 'role_assignment_failed',
        details: { targetUserId, role, error: errorMessage }
      });

      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  }, [isAdmin, toast]);

  const revokeRole = useCallback(async (
    targetUserId: string, 
    role: UserRole
  ): Promise<RoleManagementResult> => {
    if (!isAdmin) {
      const error = 'Only administrators can revoke roles';
      toast({
        title: "Åtkomst nekad",
        description: error,
        variant: "destructive"
      });
      
      securityMonitor.logEvent({
        type: 'suspicious_activity',
        identifier: 'unauthorized_role_revocation_attempt',
        details: { targetUserId, role }
      });
      
      return { success: false, error };
    }

    // Check rate limiting
    const rateLimitKey = `role_revocation_${targetUserId}`;
    if (authRateLimiter.isRateLimited(rateLimitKey)) {
      const error = 'Too many role revocation attempts. Please wait before trying again.';
      toast({
        title: "Rate limit exceeded",
        description: error,
        variant: "destructive"
      });
      
      securityMonitor.logEvent({
        type: 'rate_limit_exceeded',
        identifier: rateLimitKey,
        details: { targetUserId, role }
      });
      
      return { success: false, error };
    }

    setLoading(true);
    
    try {
      // Use the secure database function
      const { data, error } = await supabase.rpc('secure_revoke_role', {
        p_target_user_id: targetUserId,
        p_role: role
      });

      if (error) {
        throw error;
      }

      toast({
        title: "Roll återkallad",
        description: `Rollen ${role} har återkallats från användaren`,
        variant: "default"
      });

      securityMonitor.logEvent({
        type: 'auth_success',
        identifier: 'role_revocation_success',
        details: { targetUserId, role }
      });

      return { success: true };
    } catch (error: any) {
      const errorMessage = error.message || 'Ett fel inträffade vid återkallning av roll';
      
      logSecureError(error, 'useSecureRoleManagement:revokeRole');
      
      toast({
        title: "Fel vid återkallning av roll",
        description: errorMessage,
        variant: "destructive"
      });

      securityMonitor.logEvent({
        type: 'suspicious_activity',
        identifier: 'role_revocation_failed',
        details: { targetUserId, role, error: errorMessage }
      });

      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  }, [isAdmin, toast]);

  return {
    assignRole,
    revokeRole,
    loading,
    canManageRoles: isAdmin
  };
};