import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Car, Calendar, Settings, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Vehicle {
  id: string;
  registration_number: string;
  make?: string;
  model?: string;
  year?: number;
  last_service?: string;
}

const Garage = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Load vehicles from database
  useEffect(() => {
    loadVehicles();
  }, []);

  const loadVehicles = async () => {
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setVehicles(data || []);
    } catch (error) {
      console.error('Error loading vehicles:', error);
      toast({
        title: "Fel",
        description: "Kunde inte ladda fordon från databasen.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddVehicle = async () => {
    if (!registrationNumber.trim()) {
      toast({
        title: "Fel",
        description: "Registreringsnummer krävs.",
        variant: "destructive",
      });
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast({
          title: "Fel",
          description: "Du måste vara inloggad för att lägga till fordon.",
          variant: "destructive",
        });
        return;
      }

      const { error } = await supabase
        .from('vehicles')
        .insert({
          user_id: user.id,
          registration_number: registrationNumber.toUpperCase(),
          make: make.trim() || null,
          model: model.trim() || null,
          year: year.trim() ? parseInt(year) : null,
        });

      if (error) throw error;

      toast({
        title: "Framgång",
        description: "Fordon tillagt i garage.",
      });

      // Clear form and reload vehicles
      setRegistrationNumber("");
      setMake("");
      setModel("");
      setYear("");
      setIsAddDialogOpen(false);
      loadVehicles();
    } catch (error) {
      console.error('Error adding vehicle:', error);
      toast({
        title: "Fel",
        description: "Kunde inte lägga till fordon.",
        variant: "destructive",
      });
    }
  };

  const handleVehicleClick = (vehicleId: string) => {
    navigate(`/vehicle/${vehicleId}`);
  };

  const handleLogout = () => {
    // TODO: Implement logout
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="h-8 w-8 bg-gradient-primary rounded-lg flex items-center justify-center">
                <Car className="h-5 w-5 text-white" />
              </div>
              <h1 className="text-xl font-bold text-foreground">Servicebok</h1>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="sm">
                <Settings className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold text-foreground">Mitt Garage</h2>
            <p className="text-muted-foreground mt-1">
              Hantera dina fordon och servicehistorik
            </p>
          </div>
          
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="gradient" size="lg">
                <Plus className="mr-2 h-5 w-5" />
                Lägg till fordon
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle>Lägg till nytt fordon</DialogTitle>
                <DialogDescription>
                  Ange fordonsinformation för att komma igång.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="registration">Registreringsnummer</Label>
                  <Input
                    id="registration"
                    placeholder="ABC123"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    className="bg-background border-border"
                  />
                </div>
                <div>
                  <Label htmlFor="make">Märke</Label>
                  <Input
                    id="make"
                    placeholder="Volvo"
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    className="bg-background border-border"
                  />
                </div>
                <div>
                  <Label htmlFor="model">Modell</Label>
                  <Input
                    id="model"
                    placeholder="V70"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="bg-background border-border"
                  />
                </div>
                <div>
                  <Label htmlFor="year">Årsmodell</Label>
                  <Input
                    id="year"
                    placeholder="2020"
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="bg-background border-border"
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button variant="ghost" onClick={() => setIsAddDialogOpen(false)}>
                    Avbryt
                  </Button>
                  <Button variant="gradient" onClick={handleAddVehicle}>
                    Lägg till fordon
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Vehicles Grid */}
        {vehicles.length === 0 ? (
          <div className="text-center py-16">
            <div className="mx-auto h-24 w-24 bg-muted rounded-full flex items-center justify-center mb-6">
              <Car className="h-12 w-12 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              Inga fordon ännu
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Börja med att lägga till ditt första fordon. Vi hjälper dig att följa servicehistorik och underhållsschema.
            </p>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="gradient" size="lg">
                  <Plus className="mr-2 h-5 w-5" />
                  Lägg till ditt första fordon
                </Button>
              </DialogTrigger>
            </Dialog>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {vehicles.map((vehicle) => (
              <Card 
                key={vehicle.id} 
                className="bg-gradient-card border-border shadow-card hover:shadow-glow transition-smooth cursor-pointer"
                onClick={() => handleVehicleClick(vehicle.id)}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">
                      {vehicle.registration_number}
                    </CardTitle>
                    <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
                      <Car className="h-5 w-5 text-primary" />
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {vehicle.make && vehicle.model && (
                      <p className="text-sm text-muted-foreground">
                        {vehicle.make} {vehicle.model}
                      </p>
                    )}
                     {vehicle.year && (
                       <p className="text-sm text-muted-foreground">
                         År: {vehicle.year}
                       </p>
                     )}
                     {vehicle.last_service ? (
                       <div className="flex items-center text-sm text-muted-foreground">
                         <Calendar className="h-4 w-4 mr-1" />
                         Senaste service: {vehicle.last_service}
                       </div>
                     ) : (
                       <p className="text-sm text-amber-400">
                         Inga serviceposter ännu
                       </p>
                     )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Garage;