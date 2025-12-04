import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Car, Mail, Lock, Eye, EyeOff, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSecureAuth } from "@/hooks/useSecureAuth";
import { authSchema, sanitizeInput } from "@/lib/validation";
import { z } from "zod";

import SEO from "@/components/SEO";

const Login = () => {
  const navigate = useNavigate();
  const { user, loading, signIn, signUp } = useSecureAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});

  // Redirect if already authenticated
  useEffect(() => {
    if (user && !loading) {
      navigate("/garage");
    }
  }, [user, loading, navigate]);

  const validateForm = (isSignUp: boolean = false) => {
    const errors: {[key: string]: string} = {};
    
    try {
      const schema = isSignUp ? authSchema.signUp : authSchema.signIn;
      schema.parse({ email, password });
      setValidationErrors({});
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        error.issues.forEach((issue) => {
          errors[issue.path[0] as string] = issue.message;
        });
        setValidationErrors(errors);
      }
      return false;
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm(false)) {
      return;
    }

    setAuthLoading(true);
    
    // Sanitize inputs
    const sanitizedEmail = sanitizeInput(email);
    const sanitizedPassword = sanitizeInput(password);
    
    const result = await signIn(sanitizedEmail, sanitizedPassword);
    
    setAuthLoading(false);
    
    // Clear form on success
    if (result.success) {
      setEmail("");
      setPassword("");
      setValidationErrors({});
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm(true)) {
      return;
    }

    setAuthLoading(true);
    
    // Sanitize inputs
    const sanitizedEmail = sanitizeInput(email);
    const sanitizedPassword = sanitizeInput(password);
    
    const result = await signUp(sanitizedEmail, sanitizedPassword);
    
    setAuthLoading(false);
    
    // Clear form on success
    if (result.success) {
      setEmail("");
      setPassword("");
      setValidationErrors({});
    }
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = sanitizeInput(e.target.value);
    setEmail(value);
    
    // Clear validation error when user starts typing
    if (validationErrors.email) {
      setValidationErrors(prev => ({ ...prev, email: "" }));
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value; // Don't sanitize password input to preserve special characters
    setPassword(value);
    
    // Clear validation error when user starts typing
    if (validationErrors.password) {
      setValidationErrors(prev => ({ ...prev, password: "" }));
    }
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
    <>
      <SEO title="Logga in – Servicebok" description="Logga in eller skapa konto för att spåra din fordonsservice." noIndex />
      <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 flex items-center justify-center bg-gradient-primary rounded-2xl mb-6 shadow-glow">
            <Car className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">Servicebok</h1>
          <p className="text-muted-foreground mt-2">
            Spåra din fordons servicehistorik
          </p>
        </div>

        <Card className="bg-gradient-card border-border shadow-card">
          <CardHeader className="text-center">
            <CardTitle className="text-xl flex items-center justify-center gap-2">
              <Shield className="h-5 w-5" />
              Säker inloggning
            </CardTitle>
            <CardDescription>
              Logga in eller skapa ett nytt konto
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="signin" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Logga in</TabsTrigger>
                <TabsTrigger value="signup">Skapa konto</TabsTrigger>
              </TabsList>
              
              <TabsContent value="signin" className="space-y-4 mt-4">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signin-email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signin-email"
                        type="email"
                        placeholder="din@email.se"
                        value={email}
                        onChange={handleEmailChange}
                        className={`pl-10 ${validationErrors.email ? 'border-destructive' : ''}`}
                        required
                        autoComplete="email"
                        maxLength={255}
                      />
                    </div>
                    {validationErrors.email && (
                      <p className="text-sm text-destructive">{validationErrors.email}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signin-password">Lösenord</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signin-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Ditt lösenord"
                        value={password}
                        onChange={handlePasswordChange}
                        className={`pl-10 pr-10 ${validationErrors.password ? 'border-destructive' : ''}`}
                        required
                        autoComplete="current-password"
                        maxLength={255}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Dölj lösenord" : "Visa lösenord"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {validationErrors.password && (
                      <p className="text-sm text-destructive">{validationErrors.password}</p>
                    )}
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={authLoading || loading}
                  >
                    {authLoading ? "Loggar in..." : "Logga in"}
                  </Button>
                </form>
              </TabsContent>
              
              <TabsContent value="signup" className="space-y-4 mt-4">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signup-email"
                        type="email"
                        placeholder="din@email.se"
                        value={email}
                        onChange={handleEmailChange}
                        className={`pl-10 ${validationErrors.email ? 'border-destructive' : ''}`}
                        required
                        autoComplete="email"
                        maxLength={255}
                      />
                    </div>
                    {validationErrors.email && (
                      <p className="text-sm text-destructive">{validationErrors.email}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Lösenord</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signup-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Välj ett säkert lösenord"
                        value={password}
                        onChange={handlePasswordChange}
                        className={`pl-10 pr-10 ${validationErrors.password ? 'border-destructive' : ''}`}
                        required
                        autoComplete="new-password"
                        maxLength={128}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Dölj lösenord" : "Visa lösenord"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {validationErrors.password && (
                      <p className="text-sm text-destructive">{validationErrors.password}</p>
                    )}
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p>Lösenordet måste innehålla:</p>
                      <ul className="list-disc list-inside space-y-0.5 ml-2">
                        <li>Minst 8 tecken</li>
                        <li>En stor bokstav (A-Z)</li>
                        <li>En liten bokstav (a-z)</li>
                        <li>En siffra (0-9)</li>
                        <li>Ett specialtecken (@$!%*?&)</li>
                      </ul>
                    </div>
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={authLoading || loading}
                  >
                    {authLoading ? "Skapar konto..." : "Skapa konto"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Genom att logga in godkänner du våra användarvillkor och integritetspolicy
          </p>
          <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
            <Shield className="h-3 w-3" />
            <span>Säker autentisering med rate limiting och övervakning</span>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default Login;