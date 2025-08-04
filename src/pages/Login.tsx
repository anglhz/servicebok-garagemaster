import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Chrome, Car } from "lucide-react";

const Login = () => {
  const handleGoogleLogin = () => {
    // TODO: Implement Google OAuth
    console.log("Google login clicked");
  };

  return (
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
            <CardTitle className="text-xl">Välkommen tillbaka</CardTitle>
            <CardDescription>
              Logga in för att komma åt ditt garage
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleGoogleLogin}
              variant="gradient"
              size="lg"
              className="w-full"
            >
              <Chrome className="mr-2 h-5 w-5" />
              Fortsätt med Google
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          Genom att logga in godkänner du våra användarvillkor och integritetspolicy
        </p>
      </div>
    </div>
  );
};

export default Login;