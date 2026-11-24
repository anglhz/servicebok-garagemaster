import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { isDemoMode, exitDemo } from "@/lib/demoMode";

export const DemoBanner = () => {
  const navigate = useNavigate();
  if (!isDemoMode()) return null;
  return (
    <div className="sticky top-0 z-50 bg-primary text-primary-foreground px-4 py-2 flex items-center justify-between gap-3 text-sm shadow-card">
      <span className="flex items-center gap-2"><Eye className="h-4 w-4 shrink-0" />Du testar demoversionen – inget sparas</span>
      <Button size="sm" variant="secondary" onClick={() => { exitDemo(); navigate("/login"); }}>Skapa konto</Button>
    </div>
  );
};
