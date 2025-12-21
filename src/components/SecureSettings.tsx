import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, User, Shield, MessageSquare, Heart, Eye, EyeOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useSecureAuth } from "@/hooks/useSecureAuth";
import { profileSchema, contactSchema, passwordChangeSchema, sanitizeInput } from "@/lib/validation";
import { generalRateLimiter, securityMonitor, logSecureError } from "@/lib/security";
import { z } from "zod";
import { useUserRole } from "@/hooks/useUserRole";
import { SecurityDashboard } from "@/components/SecurityDashboard";

interface Profile {
  id: string;
  first_name?: string;
  last_name?: string;
}

const Settings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, signOut } = useSecureAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  
  // Profile form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  
  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  
  // Contact form state
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  
  // Validation errors
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});

  useEffect(() => {
    if (!user) {
      navigate("/login");
      return;
    }
    fetchProfile();
  }, [user, navigate]);

  const fetchProfile = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error && error.code !== "PGRST116") {
        logSecureError(error, 'fetchProfile');
        throw error;
      }

      if (data) {
        setProfile(data);
        setFirstName(data.first_name || "");
        setLastName(data.last_name || "");
        setEmail(user.email || "");
      } else {
        // Create profile if it doesn't exist
        const newProfile = {
          id: user.id,
          first_name: "",
          last_name: "",
        };

        const { error: insertError } = await supabase
          .from("profiles")
          .insert(newProfile);

        if (insertError) {
          logSecureError(insertError, 'createProfile');
          throw insertError;
        }

        setProfile(newProfile);
        setEmail(user.email || "");
      }
    } catch (error) {
      logSecureError(error, 'fetchProfile');
      toast({
        title: "Fel",
        description: "Kunde inte hämta profilinformation",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const validateAndSanitizeProfile = () => {
    const sanitizedData = {
      first_name: sanitizeInput(firstName),
      last_name: sanitizeInput(lastName),
      email: sanitizeInput(email),
    };

    try {
      profileSchema.parse(sanitizedData);
      setValidationErrors({});
      return sanitizedData;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: {[key: string]: string} = {};
        error.issues.forEach((issue) => {
          errors[issue.path[0] as string] = issue.message;
        });
        setValidationErrors(errors);
      }
      return null;
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Rate limiting check
    if (generalRateLimiter.isRateLimited(`profile_update_${user?.id}`)) {
      toast({
        title: "För många försök",
        description: "Vänta en minut innan du försöker igen",
        variant: "destructive",
      });
      return;
    }

    const validatedData = validateAndSanitizeProfile();
    if (!validatedData || !user) return;

    setUpdating(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update(validatedData)
        .eq("id", user.id);

      if (error) {
        logSecureError(error, 'updateProfile');
        securityMonitor.logEvent({
          type: 'suspicious_activity',
          identifier: user.email || 'unknown',
          details: { action: 'profile_update_failed', error: error.message }
        });
        throw error;
      }

      // Log successful profile update
      await supabase.rpc('log_security_event', {
        p_action: 'profile_updated',
        p_resource_type: 'profile',
        p_resource_id: user.id,
        p_success: true
      });

      toast({
        title: "Profil uppdaterad",
        description: "Din profilinformation har sparats",
      });

      // Update local state
      setProfile(prev => prev ? { ...prev, ...validatedData } : null);
      
    } catch (error) {
      toast({
        title: "Fel",
        description: "Kunde inte uppdatera profilen",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const validatePasswordChange = () => {
    try {
      passwordChangeSchema.parse({
        currentPassword,
        newPassword,
        confirmPassword
      });
      setValidationErrors({});
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: {[key: string]: string} = {};
        error.issues.forEach((issue) => {
          errors[issue.path[0] as string] = issue.message;
        });
        setValidationErrors(errors);
      }
      return false;
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Rate limiting check
    if (generalRateLimiter.isRateLimited(`password_change_${user?.id}`)) {
      toast({
        title: "För många försök",
        description: "Vänta en minut innan du försöker igen",
        variant: "destructive",
      });
      return;
    }

    if (!validatePasswordChange() || !user) return;

    setUpdating(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        logSecureError(error, 'changePassword');
        securityMonitor.logEvent({
          type: 'auth_failure',
          identifier: user.email || 'unknown',
          details: { action: 'password_change_failed', error: error.message }
        });
        throw error;
      }

      // Log successful password change
      await supabase.rpc('log_security_event', {
        p_action: 'password_changed',
        p_resource_type: 'auth',
        p_resource_id: user.id,
        p_success: true
      });

      toast({
        title: "Lösenord ändrat",
        description: "Ditt lösenord har uppdaterats framgångsrikt",
      });

      // Clear form
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setValidationErrors({});
      
    } catch (error) {
      toast({
        title: "Fel",
        description: "Kunde inte ändra lösenordet. Kontrollera ditt nuvarande lösenord.",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const validateAndSanitizeContact = () => {
    const sanitizedData = {
      subject: sanitizeInput(subject),
      message: sanitizeInput(message),
    };

    try {
      contactSchema.parse(sanitizedData);
      setValidationErrors({});
      return sanitizedData;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: {[key: string]: string} = {};
        error.issues.forEach((issue) => {
          errors[issue.path[0] as string] = issue.message;
        });
        setValidationErrors(errors);
      }
      return null;
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Rate limiting check
    if (generalRateLimiter.isRateLimited(`contact_${user?.id}`)) {
      toast({
        title: "För många försök",
        description: "Vänta en minut innan du försöker igen",
        variant: "destructive",
      });
      return;
    }

    const validatedData = validateAndSanitizeContact();
    if (!validatedData || !user) return;

    setUpdating(true);

    try {
      // Log contact attempt
      await supabase.rpc('log_security_event', {
        p_action: 'contact_submitted',
        p_resource_type: 'support',
        p_details: { subject: validatedData.subject },
        p_success: true
      });

      toast({
        title: "Meddelande skickat",
        description: "Vi återkommer till dig inom kort",
      });

      // Clear form
      setSubject("");
      setMessage("");
      setValidationErrors({});
      
    } catch (error) {
      logSecureError(error, 'sendMessage');
      toast({
        title: "Fel",
        description: "Kunde inte skicka meddelandet",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
  };

  const togglePasswordVisibility = (field: 'current' | 'new' | 'confirm') => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Laddar...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-6">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/garage")}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Tillbaka till garage
          </Button>
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-foreground">Inställningar</h1>
            <Button onClick={handleSignOut} variant="outline">
              Logga ut
            </Button>
          </div>
        </div>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Profil
            </TabsTrigger>
            <TabsTrigger value="security" className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Säkerhet
            </TabsTrigger>
            <TabsTrigger value="contact" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Kontakt
            </TabsTrigger>
            <TabsTrigger value="support" className="flex items-center gap-2">
              <Heart className="h-4 w-4" />
              Support
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Profilinformation</CardTitle>
                <CardDescription>
                  Uppdatera din personliga information
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">Förnamn</Label>
                      <Input
                        id="firstName"
                        placeholder="Förnamn"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        disabled={updating}
                      />
                      {validationErrors.first_name && (
                        <p className="text-sm text-destructive">{validationErrors.first_name}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Efternamn</Label>
                      <Input
                        id="lastName"
                        placeholder="Efternamn"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        disabled={updating}
                      />
                      {validationErrors.last_name && (
                        <p className="text-sm text-destructive">{validationErrors.last_name}</p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="din@email.se"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={updating}
                    />
                    {validationErrors.email && (
                      <p className="text-sm text-destructive">{validationErrors.email}</p>
                    )}
                  </div>
                  <Button type="submit" disabled={updating}>
                    {updating ? "Uppdaterar..." : "Uppdatera profil"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security" className="space-y-4">
            {/* Security Dashboard for admins */}
            <SecurityDashboard />
            
            <Card>
              <CardHeader>
                <CardTitle>Ändra lösenord</CardTitle>
                <CardDescription>
                  Ändra ditt lösenord för ökad säkerhet
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword">Nuvarande lösenord</Label>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        type={showPasswords.current ? "text" : "password"}
                        placeholder="Nuvarande lösenord"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        disabled={updating}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                        onClick={() => togglePasswordVisibility('current')}
                        aria-label={showPasswords.current ? "Dölj lösenord" : "Visa lösenord"}
                      >
                        {showPasswords.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {validationErrors.currentPassword && (
                      <p className="text-sm text-destructive">{validationErrors.currentPassword}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="newPassword">Nytt lösenord</Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showPasswords.new ? "text" : "password"}
                        placeholder="Nytt lösenord"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        disabled={updating}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                        onClick={() => togglePasswordVisibility('new')}
                        aria-label={showPasswords.new ? "Dölj lösenord" : "Visa lösenord"}
                      >
                        {showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {validationErrors.newPassword && (
                      <p className="text-sm text-destructive">{validationErrors.newPassword}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Bekräfta nytt lösenord</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showPasswords.confirm ? "text" : "password"}
                        placeholder="Bekräfta nytt lösenord"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={updating}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                        onClick={() => togglePasswordVisibility('confirm')}
                        aria-label={showPasswords.confirm ? "Dölj lösenord" : "Visa lösenord"}
                      >
                        {showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {validationErrors.confirmPassword && (
                      <p className="text-sm text-destructive">{validationErrors.confirmPassword}</p>
                    )}
                  </div>
                  <Button type="submit" disabled={updating}>
                    {updating ? "Uppdaterar..." : "Ändra lösenord"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contact" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Kontakta oss</CardTitle>
                <CardDescription>
                  Skicka ett meddelande till vårt supportteam
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSendMessage} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="subject">Ämne</Label>
                    <Input
                      id="subject"
                      placeholder="Ämne"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      disabled={updating}
                    />
                    {validationErrors.subject && (
                      <p className="text-sm text-destructive">{validationErrors.subject}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="message">Meddelande</Label>
                    <Textarea
                      id="message"
                      placeholder="Ditt meddelande"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={4}
                      disabled={updating}
                    />
                    {validationErrors.message && (
                      <p className="text-sm text-destructive">{validationErrors.message}</p>
                    )}
                  </div>
                  <Button type="submit" disabled={updating}>
                    {updating ? "Skickar..." : "Skicka meddelande"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="support">
            <Card>
              <CardHeader>
                <CardTitle>Support</CardTitle>
                <CardDescription>
                  Vanliga frågor och svar
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold">Vanliga frågor</h2>
                  <div className="space-y-2">
                    <h3 className="text-lg">Hur återställer jag mitt lösenord?</h3>
                    <p>
                      Du kan återställa ditt lösenord genom att klicka på "Glömt lösenord" på inloggningssidan.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg">Hur uppdaterar jag min profilinformation?</h3>
                    <p>
                      Du kan uppdatera din profilinformation under fliken "Profil" i inställningarna.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Settings;
