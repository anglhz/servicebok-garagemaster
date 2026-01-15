import { Car, Settings, Plus, LayoutDashboard } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useHaptics } from "@/hooks/useHaptics";

interface BottomNavigationProps {
  onAddVehicle: () => void;
}

export const BottomNavigation = ({ onAddVehicle }: BottomNavigationProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { impactLight } = useHaptics();

  const handleNavigation = async (path: string) => {
    await impactLight();
    navigate(path);
  };

  const handleAddVehicle = async () => {
    await impactLight();
    onAddVehicle();
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border safe-area-bottom">
      <div className="flex items-center justify-around h-16 px-4">
        <Button
          variant="ghost"
          size="sm"
          className={`flex flex-col items-center gap-1 h-auto py-2 button-press transition-quick ${
            isActive('/garage') ? 'text-primary' : 'text-muted-foreground'
          }`}
          onClick={() => handleNavigation('/garage')}
        >
          <Car className="h-5 w-5" />
          <span className="text-xs">Garage</span>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className={`flex flex-col items-center gap-1 h-auto py-2 button-press transition-quick ${
            isActive('/dashboard') ? 'text-primary' : 'text-muted-foreground'
          }`}
          onClick={() => handleNavigation('/dashboard')}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span className="text-xs">Dashboard</span>
        </Button>

        {/* Floating Add Button */}
        <Button
          variant="gradient"
          size="sm"
          className="h-12 w-12 rounded-full shadow-glow button-press hover-lift"
          onClick={handleAddVehicle}
        >
          <Plus className="h-6 w-6" />
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className={`flex flex-col items-center gap-1 h-auto py-2 button-press transition-quick ${
            isActive('/settings') ? 'text-primary' : 'text-muted-foreground'
          }`}
          onClick={() => handleNavigation('/settings')}
        >
          <Settings className="h-5 w-5" />
          <span className="text-xs">Inställningar</span>
        </Button>
      </div>
    </div>
  );
};