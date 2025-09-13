import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useNativeApp } from "@/hooks/useNativeApp";
import SEO from "@/components/SEO";

const Index = () => {
  const navigate = useNavigate();
  
  // Native app support
  useNativeApp();

  useEffect(() => {
    // For now, redirect to login. Later this would check auth state
    navigate("/login");
  }, [navigate]);

  return (
    <>
      <SEO title="Servicebok – Fordonservice Spårare" description="Spåra servicehistorik och underhåll för dina fordon med Servicebok." />
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">Laddar Servicebok...</h1>
          <p className="text-xl text-muted-foreground">Omdirigerar dig till inloggning</p>
        </div>
      </div>
    </>
  );
};

export default Index;
