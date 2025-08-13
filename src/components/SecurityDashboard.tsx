import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Shield, AlertTriangle, CheckCircle, Clock, Eye, Lock } from 'lucide-react';
import { securityMonitor, SecurityEvent } from '@/lib/security';
import { useUserRole } from '@/hooks/useUserRole';

interface SecurityDashboardProps {
  className?: string;
}

export const SecurityDashboard: React.FC<SecurityDashboardProps> = ({ className = '' }) => {
  const [events, setEvents] = React.useState<SecurityEvent[]>([]);
  const [showDetails, setShowDetails] = React.useState(false);
  const { isAdmin, loading } = useUserRole();

  // If not admin, show access denied
  if (loading) {
    return (
      <div className={className}>
        <Card>
          <CardContent className="flex items-center justify-center p-8">
            <div className="text-center">
              <Shield className="h-8 w-8 mx-auto mb-4 text-muted-foreground animate-pulse" />
              <p className="text-muted-foreground">Laddar säkerhetsinformation...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className={className}>
        <Card>
          <CardContent className="flex items-center justify-center p-8">
            <div className="text-center">
              <Lock className="h-8 w-8 mx-auto mb-4 text-muted-foreground" />
              <h3 className="font-semibold mb-2">Åtkomst nekad</h3>
              <p className="text-muted-foreground text-sm">
                Du behöver administratörsbehörighet för att visa säkerhetsinformation.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  React.useEffect(() => {
    // Get recent security events
    const recentEvents = securityMonitor.getEvents().slice(-10);
    setEvents(recentEvents);
  }, []);

  const getEventIcon = (type: SecurityEvent['type']) => {
    switch (type) {
      case 'auth_success':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'auth_failure':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case 'rate_limit_exceeded':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'suspicious_activity':
        return <Shield className="h-4 w-4 text-orange-500" />;
      default:
        return <Shield className="h-4 w-4 text-blue-500" />;
    }
  };

  const getEventBadgeVariant = (type: SecurityEvent['type']) => {
    switch (type) {
      case 'auth_success':
        return 'default';
      case 'auth_failure':
        return 'destructive';
      case 'rate_limit_exceeded':
        return 'secondary';
      case 'suspicious_activity':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  const formatEventType = (type: SecurityEvent['type']) => {
    const types = {
      auth_success: 'Lyckad inloggning',
      auth_failure: 'Misslyckad inloggning',
      rate_limit_exceeded: 'Rate limit överskriden',
      suspicious_activity: 'Misstänkt aktivitet',
    };
    return types[type] || type;
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('sv-SE');
  };

  const getSecurityStatus = () => {
    const recentFailures = events.filter(
      event => event.type === 'auth_failure' && 
      Date.now() - event.timestamp < 60 * 60 * 1000 // Last hour
    ).length;

    const recentRateLimits = events.filter(
      event => event.type === 'rate_limit_exceeded' && 
      Date.now() - event.timestamp < 60 * 60 * 1000 // Last hour
    ).length;

    if (recentFailures > 3 || recentRateLimits > 2) {
      return { status: 'warning', message: 'Förhöjd säkerhetsaktivitet detekterad' };
    }

    if (recentFailures > 0 || recentRateLimits > 0) {
      return { status: 'caution', message: 'Viss säkerhetsaktivitet registrerad' };
    }

    return { status: 'good', message: 'Inga säkerhetsproblem detekterade' };
  };

  const securityStatus = getSecurityStatus();

  return (
    <div className={className}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Säkerhetsöversikt
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Security Status */}
          <Alert className={
            securityStatus.status === 'warning' ? 'border-red-200 bg-red-50' :
            securityStatus.status === 'caution' ? 'border-yellow-200 bg-yellow-50' :
            'border-green-200 bg-green-50'
          }>
            <Shield className="h-4 w-4" />
            <AlertDescription>
              {securityStatus.message}
            </AlertDescription>
          </Alert>

          {/* Recent Events */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-medium">Senaste säkerhetshändelser</h4>
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <Eye className="h-3 w-3" />
                {showDetails ? 'Dölj detaljer' : 'Visa detaljer'}
              </button>
            </div>
            
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {events.length === 0 ? (
                <p className="text-sm text-muted-foreground">Inga händelser att visa</p>
              ) : (
                events.map((event, index) => (
                  <div key={index} className="flex items-center justify-between p-2 rounded border">
                    <div className="flex items-center gap-2">
                      {getEventIcon(event.type)}
                      <span className="text-sm">{formatEventType(event.type)}</span>
                      <Badge variant={getEventBadgeVariant(event.type)} className="text-xs">
                        {event.identifier.split('@')[0]}...
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatTimestamp(event.timestamp)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Security Settings Info */}
          <div className="text-xs text-muted-foreground space-y-1">
            <p>• Rate limiting: 5 försök per 15 minuter</p>
            <p>• Lösenord kräver: stora/små bokstäver, siffror, specialtecken</p>
            <p>• All aktivitet loggas för säkerhetsövervakning</p>
            <p>• Automatisk utloggning efter inaktivitet</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};