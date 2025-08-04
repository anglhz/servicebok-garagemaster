import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // For now, redirect to login. Later this would check auth state
    navigate("/login");
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4">Loading Servicebok...</h1>
        <p className="text-xl text-muted-foreground">Redirecting you to login</p>
      </div>
    </div>
  );
};

export default Index;
