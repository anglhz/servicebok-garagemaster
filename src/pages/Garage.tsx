import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Car, Calendar, Settings, LogOut, Wifi, WifiOff, Loader2 } from "lucide-react";
import servicebokLogo from "@/assets/servicebok-logo-new.png";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/db";
import { isDemoMode } from "@/lib/demoMode";
import { DemoBanner } from "@/components/DemoBanner";
import { useToast } from "@/hooks/use-toast";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useNativeApp } from "@/hooks/useNativeApp";
import { useOfflineStorage } from "@/hooks/useOfflineStorage";
import { useHaptics } from "@/hooks/useHaptics";
import { BottomNavigation } from "@/components/BottomNavigation";
import { PullToRefreshIndicator } from "@/components/PullToRefreshIndicator";
import { SwipeableCard } from "@/components/SwipeableCard";
import { AnimatedPage } from "@/components/AnimatedPage";
import SEO from "@/components/SEO";
interface Vehicle {
  id: string;
  registration_number: string;
  make?: string;
  model?: string;
  year?: number;
  last_service?: string;
  service_entries?: Array<{ id: string; date: string }>;
}
const Garage = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [addingVehicle, setAddingVehicle] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // Mobile hooks
  useNativeApp();
  const { isOnline, cacheVehicles, getCachedVehicles, hasCachedData } = useOfflineStorage();
  const { impactLight, notificationSuccess, notificationError } = useHaptics();
  
  const loadVehicles = async () => {
    try {
      if (isOnline) {
        const { data, error } = await supabase
          .from('vehicles')
          .select(`
            *,
            service_entries(id, date)
          `)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        const vehicleData = data || [];
        setVehicles(vehicleData);
        if (!isDemoMode()) cacheVehicles(vehicleData);
        
        if (isRefreshing) {
          await notificationSuccess();
        }
      } else {
        // Load from cache when offline
        const cachedVehicles = getCachedVehicles();
        setVehicles(cachedVehicles);
        
        if (cachedVehicles.length === 0) {
          toast({
            title: "Offline",
            description: "Ingen cachad data tillgänglig.",
            variant: "destructive"
          });
        } else {
          toast({
            title: "Offline läge",
            description: `Visar ${cachedVehicles.length} cachade fordon.`
          });
        }
      }
    } catch (error) {
      console.error('Error loading vehicles:', error);
      
      // Try to load from cache on error
      const cachedVehicles = getCachedVehicles();
      if (cachedVehicles.length > 0) {
        setVehicles(cachedVehicles);
        toast({
          title: "Anslutningsfel",
          description: "Visar cachade fordon.",
          variant: "destructive"
        });
      } else {
        toast({
          title: "Fel",
          description: "Kunde inte ladda fordon.",
          variant: "destructive"
        });
      }
      
      if (isRefreshing) {
        await notificationError();
      }
    } finally {
      setLoading(false);
    }
  };

  // Pull to refresh
  const { isRefreshing, pullDistance, isTriggered } = usePullToRefresh({
    onRefresh: loadVehicles,
    threshold: 80
  });

  // Load vehicles from database
  useEffect(() => {
    loadVehicles();
  }, []);
  const handleAddVehicle = async () => {
    if (!registrationNumber.trim()) {
      await notificationError();
      toast({
        title: "Fel",
        description: "Registreringsnummer krävs.",
        variant: "destructive"
      });
      return;
    }

    if (!isOnline) {
      await notificationError();
      toast({
        title: "Offline",
        description: "Du kan inte lägga till fordon offline.",
        variant: "destructive"
      });
      return;
    }

    setAddingVehicle(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        await notificationError();
        toast({
          title: "Fel",
          description: "Du måste vara inloggad för att lägga till fordon.",
          variant: "destructive"
        });
        return;
      }

      const { error } = await supabase.from('vehicles').insert({
        user_id: user.id,
        registration_number: registrationNumber.toUpperCase(),
        make: make.trim() || null,
        model: model.trim() || null,
        year: year.trim() ? parseInt(year) : null
      });

      if (error) throw error;

      // Trigger N8N workflow with registration number
      try {
        const { data: webhookResult, error: webhookError } = await supabase.functions.invoke('trigger-n8n-workflow', {
          body: {
            registrationNumber: registrationNumber.toUpperCase(),
            vehicleData: {
              make: make.trim() || null,
              model: model.trim() || null,
              year: year.trim() ? parseInt(year) : null
            }
          }
        });

        if (webhookError) {
          console.error('N8N webhook invoke error:', webhookError);
          toast({
            title: "Varning",
            description: "Fordon tillagt men webhook misslyckades. Se konsol för detaljer.",
            variant: "destructive"
          });
        } else if (webhookResult?.success === false) {
          console.error('N8N webhook function error:', webhookResult);
          toast({
            title: "Webhook fel", 
            description: `N8N: ${webhookResult.error || 'Okänt fel'}`,
            variant: "destructive"
          });
        } else if (webhookResult?.success === true) {
          console.log('N8N webhook success:', webhookResult);
          if (webhookResult.dryRun) {
            toast({
              title: "Dry Run OK",
              description: `Webhook konfigurerad för ${webhookResult.diagnostics?.webhookHostname}`,
            });
          }
        }
      } catch (webhookError) {
        console.error('Failed to trigger N8N workflow:', webhookError);
        toast({
          title: "Webhook fel",
          description: "Kunde inte anropa N8N workflow. Se konsol för detaljer.", 
          variant: "destructive"
        });
        // Don't throw - vehicle was created successfully, webhook failure is non-critical
      }

      await notificationSuccess();
      toast({
        title: "Framgång",
        description: "Fordon tillagt i garage."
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
      await notificationError();
      toast({
        title: "Fel",
        description: "Kunde inte lägga till fordon.",
        variant: "destructive"
      });
    } finally {
      setAddingVehicle(false);
    }
  };
  const handleVehicleClick = async (vehicleId: string) => {
    await impactLight();
    navigate(`/vehicle/${vehicleId}`);
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    if (!isOnline) {
      await notificationError();
      toast({
        title: "Offline",
        description: "Du kan inte ta bort fordon offline.",
        variant: "destructive"
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', vehicleId);

      if (error) throw error;

      await notificationSuccess();
      toast({
        title: "Framgång",
        description: "Fordon borttaget från garage."
      });

      loadVehicles();
    } catch (error) {
      console.error('Error deleting vehicle:', error);
      await notificationError();
      toast({
        title: "Fel",
        description: "Kunde inte ta bort fordon.",
        variant: "destructive"
      });
    }
  };

  const handleEditVehicle = async (vehicleId: string) => {
    await impactLight();
    // Navigate to edit mode in vehicle detail
    navigate(`/vehicle/${vehicleId}?edit=true`);
  };
  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast({
          title: "Fel",
          description: "Kunde inte logga ut",
          variant: "destructive"
        });
        return;
      }
      
      toast({
        title: "Utloggad",
        description: "Du har loggats ut framgångsrikt",
      });
      
      navigate("/login");
    } catch (error) {
      console.error('Error during logout:', error);
      toast({
        title: "Fel",
        description: "Ett oväntat fel inträffade vid utloggning",
        variant: "destructive"
      });
    }
  };
  return (
    <>
      <SEO title="Garage – Mina fordon | Servicebok" description="Hantera dina fordon och serviceposter i Servicebok." />
      <AnimatedPage animation="fade" className="min-h-screen bg-background pb-20">
        <DemoBanner />
      
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <img 
                src={servicebokLogo} 
                alt="Servicebok" 
                className="h-10 w-auto"
              />
            </div>
            <div className="flex items-center space-x-2">
              {/* Network status indicator */}
              <div className="flex items-center">
                {isOnline ? (
                  <Wifi className="h-4 w-4 text-green-500" />
                ) : (
                  <WifiOff className="h-4 w-4 text-red-500" />
                )}
              </div>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div>
            <h2 className="text-3xl font-bold text-foreground">Mitt Garage</h2>
            <p className="text-muted-foreground mt-1">
              Hantera dina fordon och servicehistorik
            </p>
          </div>
          
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="gradient" size="lg" className="mt-4">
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
                  <Input id="registration" placeholder="ABC123" value={registrationNumber} onChange={e => setRegistrationNumber(e.target.value)} className="bg-background border-border" />
                </div>
                <div>
                  <Label htmlFor="make">Märke</Label>
                  <Input id="make" placeholder="Volvo" value={make} onChange={e => setMake(e.target.value)} className="bg-background border-border" />
                </div>
                <div>
                  <Label htmlFor="model">Modell</Label>
                  <Input id="model" placeholder="V70" value={model} onChange={e => setModel(e.target.value)} className="bg-background border-border" />
                </div>
                <div>
                  <Label htmlFor="year">Årsmodell</Label>
                  <Input id="year" placeholder="2020" type="number" value={year} onChange={e => setYear(e.target.value)} className="bg-background border-border" />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button variant="ghost" onClick={() => setIsAddDialogOpen(false)} disabled={addingVehicle}>
                    Avbryt
                  </Button>
                  <Button variant="gradient" onClick={handleAddVehicle} disabled={addingVehicle}>
                    {addingVehicle ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Lägger till...
                      </>
                    ) : (
                      "Lägg till fordon"
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Vehicles Grid */}
        {vehicles.length === 0 ? (
          <div className="text-center py-16 animate-fade-in-up">
            <div className="mx-auto h-24 w-24 bg-muted rounded-full flex items-center justify-center mb-6 animate-bounce-in">
              <Car className="h-12 w-12 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              {!isOnline && hasCachedData() ? 'Offline läge' : 'Inga fordon ännu'}
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              {!isOnline 
                ? 'Anslut till internet för att se dina fordon.' 
                : 'Börja med att lägga till ditt första fordon. Vi hjälper dig att följa servicehistorik och underhållsschema.'
              }
            </p>
            {isOnline && (
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="gradient" size="lg" className="button-press hover-lift">
                    <Plus className="mr-2 h-5 w-5" />
                    Lägg till ditt första fordon
                  </Button>
                </DialogTrigger>
              </Dialog>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {vehicles.map((vehicle, index) => (
              <div key={vehicle.id} className="animate-card-in" style={{ animationDelay: `${index * 0.1}s` }}>
                <SwipeableCard
                  onTap={() => handleVehicleClick(vehicle.id)}
                  onSwipeLeft={() => handleDeleteVehicle(vehicle.id)}
                  onSwipeRight={() => handleEditVehicle(vehicle.id)}
                  className="bg-gradient-card border-border shadow-card hover-lift"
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
                      {vehicle.service_entries && vehicle.service_entries.length > 0 ? (
                        <div className="flex items-center text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4 mr-1" />
                          {vehicle.service_entries.length} service{vehicle.service_entries.length > 1 ? 'ar' : ''} registrerad{vehicle.service_entries.length > 1 ? 'e' : ''}
                        </div>
                      ) : (
                        <p className="text-sm text-amber-400">Ingen service registrerad</p>
                      )}
                    </div>
                  </CardContent>
                </SwipeableCard>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNavigation onAddVehicle={() => setIsAddDialogOpen(true)} />
    </AnimatedPage>
    </>
  );
};
export default Garage;