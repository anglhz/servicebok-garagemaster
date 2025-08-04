import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ArrowLeft, Plus, Calendar, Wrench, FileText, Upload, AlertCircle, Edit2, Trash2, MoreVertical } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";

interface ServiceEntry {
  id: string;
  vehicle_id: string;
  user_id: string;
  type: "service" | "repair";
  date: string;
  mileage: number;
  workshop: string;
  comments: string;
  receipt_url?: string;
  created_at: string;
  updated_at: string;
}

interface Vehicle {
  id: string;
  registration_number: string;
  make?: string;
  model?: string;
  year?: number;
  current_mileage?: number;
}

interface ServiceInterval {
  name: string;
  intervalKm: number;
  serviceType: string;
}

const VehicleDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [entries, setEntries] = useState<ServiceEntry[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ServiceEntry | null>(null);
  const [entryType, setEntryType] = useState<"service" | "repair">("service");
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [formData, setFormData] = useState({
    date: "",
    mileage: "",
    workshop: "",
    comments: "",
  });
  const [currentMileageInput, setCurrentMileageInput] = useState("");

  useEffect(() => {
    const fetchVehicle = async () => {
      if (!id) return;
      
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      
      if (error) {
        console.error('Error fetching vehicle:', error);
        return;
      }
      
    setVehicle(data);
    setCurrentMileageInput(data?.current_mileage?.toString() || "");
  };

    const fetchServiceEntries = async () => {
      if (!id) return;
      
      const { data, error } = await supabase
        .from('service_entries')
        .select('*')
        .eq('vehicle_id', id)
        .order('date', { ascending: false });
      
      if (error) {
        console.error('Error fetching service entries:', error);
        return;
      }
      
      setEntries((data || []) as ServiceEntry[]);
    };

    fetchVehicle();
    fetchServiceEntries();
  }, [id]);

  // Define service intervals
  const serviceIntervals: ServiceInterval[] = [
    { name: "Oljebyte", intervalKm: 10000, serviceType: "oil_change" },
    { name: "Bromsinspection", intervalKm: 15000, serviceType: "brake_inspection" },
    { name: "Däckrotation", intervalKm: 8000, serviceType: "tire_rotation" },
    { name: "Luftfilter", intervalKm: 12000, serviceType: "air_filter" },
  ];

  // Calculate service status for each interval
  const calculateServiceStatus = (interval: ServiceInterval) => {
    if (!vehicle?.current_mileage) {
      return { status: "unknown", dueMileage: 0, kmUntilDue: 0 };
    }

    // Find the last service of this type
    const lastService = entries
      .filter(entry => entry.type === "service")
      .find(entry => entry.comments?.toLowerCase().includes(interval.serviceType.replace('_', ' ')) || 
                     entry.comments?.toLowerCase().includes(interval.name.toLowerCase()));

    const lastServiceMileage = lastService ? lastService.mileage : 0;
    const nextDueMileage = lastServiceMileage + interval.intervalKm;
    const kmUntilDue = nextDueMileage - vehicle.current_mileage;

    let status: string;
    if (kmUntilDue <= 0) {
      status = "overdue";
    } else if (kmUntilDue <= 1000) { // Due within 1000km
      status = "due";
    } else {
      status = "upcoming";
    }

    return { status, dueMileage: nextDueMileage, kmUntilDue };
  };

  const serviceStatusData = serviceIntervals.map(interval => ({
    ...interval,
    ...calculateServiceStatus(interval)
  }));

  const handleAddEntry = async () => {
    if (formData.date && formData.mileage && formData.workshop && id) {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        console.error('User not authenticated');
        return;
      }

      const newEntry = {
        vehicle_id: id,
        user_id: user.id,
        type: entryType,
        date: formData.date,
        mileage: parseInt(formData.mileage),
        workshop: formData.workshop,
        comments: formData.comments,
      };

      const { data, error } = await supabase
        .from('service_entries')
        .insert([newEntry])
        .select()
        .single();

      if (error) {
        console.error('Error saving service entry:', error);
        return;
      }

      // Add to local state for immediate UI update
      setEntries([data as ServiceEntry, ...entries]);
      setFormData({ date: "", mileage: "", workshop: "", comments: "" });
      setIsAddDialogOpen(false);
    }
  };

  const handleEditEntry = (entry: ServiceEntry) => {
    setEditingEntry(entry);
    setEntryType(entry.type);
    setFormData({
      date: entry.date,
      mileage: entry.mileage.toString(),
      workshop: entry.workshop,
      comments: entry.comments || "",
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateEntry = async () => {
    if (!editingEntry || !formData.date || !formData.mileage || !formData.workshop) return;

    const { error } = await supabase
      .from('service_entries')
      .update({
        type: entryType,
        date: formData.date,
        mileage: parseInt(formData.mileage),
        workshop: formData.workshop,
        comments: formData.comments,
      })
      .eq('id', editingEntry.id);

    if (error) {
      console.error('Error updating service entry:', error);
      toast({
        title: "Fel",
        description: "Kunde inte uppdatera serviceposten",
        variant: "destructive"
      });
      return;
    }

    // Update local state
    setEntries(entries.map(entry => 
      entry.id === editingEntry.id 
        ? { 
            ...entry, 
            type: entryType,
            date: formData.date,
            mileage: parseInt(formData.mileage),
            workshop: formData.workshop,
            comments: formData.comments
          }
        : entry
    ));

    setFormData({ date: "", mileage: "", workshop: "", comments: "" });
    setEditingEntry(null);
    setIsEditDialogOpen(false);
    
    toast({
      title: "Uppdaterat",
      description: "Serviceposten har uppdaterats",
    });
  };

  const handleDeleteEntry = async (entryId: string) => {
    const { error } = await supabase
      .from('service_entries')
      .delete()
      .eq('id', entryId);

    if (error) {
      console.error('Error deleting service entry:', error);
      toast({
        title: "Fel",
        description: "Kunde inte ta bort serviceposten",
        variant: "destructive"
      });
      return;
    }

    setEntries(entries.filter(entry => entry.id !== entryId));
    
    toast({
      title: "Borttaget",
      description: "Serviceposten har tagits bort",
    });
  };

  const handleDeleteVehicle = async () => {
    if (!id) return;

    const { error } = await supabase
      .from('vehicles')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting vehicle:', error);
      toast({
        title: "Fel",
        description: "Kunde inte ta bort fordonet",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Borttaget",
      description: "Fordonet har tagits bort",
    });
    
    navigate('/garage');
  };

  const handleUpdateCurrentMileage = async () => {
    if (!id || !currentMileageInput) return;

    const { error } = await supabase
      .from('vehicles')
      .update({ current_mileage: parseInt(currentMileageInput) })
      .eq('id', id);

    if (error) {
      console.error('Error updating current mileage:', error);
      toast({
        title: "Fel",
        description: "Kunde inte uppdatera nuvarande miltal",
        variant: "destructive"
      });
      return;
    }

    setVehicle(prev => prev ? { ...prev, current_mileage: parseInt(currentMileageInput) } : null);
    
    toast({
      title: "Uppdaterat",
      description: "Nuvarande miltal har uppdaterats",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "due": return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "overdue": return "bg-destructive/20 text-destructive border-destructive/30";
      case "upcoming": return "bg-primary/20 text-primary border-primary/30";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "due": return "förfallen";
      case "overdue": return "försenad";
      case "upcoming": return "kommande";
      default: return status;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16 space-x-4">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate("/garage")}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Tillbaka till garage
            </Button>
            <div className="h-8 w-px bg-border" />
            <div>
              <h1 className="text-xl font-bold text-foreground">
                {vehicle?.registration_number || 'Laddar...'}
              </h1>
              <p className="text-sm text-muted-foreground">
                {vehicle?.make} {vehicle?.model} {vehicle?.year ? `(${vehicle.year})` : ''}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Service Intervals */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Current Mileage Card */}
            <Card className="bg-gradient-card border-border shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Wrench className="h-5 w-5 mr-2 text-primary" />
                  Nuvarande miltal
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center space-x-2">
                    <Input
                      type="number"
                      placeholder="Ange nuvarande miltal"
                      value={currentMileageInput}
                      onChange={(e) => setCurrentMileageInput(e.target.value)}
                      className="bg-background border-border flex-1"
                    />
                    <Button 
                      variant="gradient" 
                      size="sm" 
                      onClick={handleUpdateCurrentMileage}
                      disabled={!currentMileageInput}
                    >
                      Spara
                    </Button>
                  </div>
                  {vehicle?.current_mileage && (
                    <p className="text-sm text-muted-foreground">
                      Nuvarande: {vehicle.current_mileage.toLocaleString()} mil ({(vehicle.current_mileage * 10).toLocaleString()} km)
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-card border-border shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <AlertCircle className="h-5 w-5 mr-2 text-primary" />
                  Serviceintervaller
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {serviceStatusData.map((interval, index) => (
                  <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-background/50">
                    <div>
                      <p className="font-medium text-sm">{interval.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {interval.status === "unknown" ? "Sätt nuvarande miltal för att se status" :
                         interval.kmUntilDue <= 0 ? `${Math.abs(interval.kmUntilDue).toLocaleString()} mil (${(Math.abs(interval.kmUntilDue) * 10).toLocaleString()} km) försenat` :
                         `${interval.kmUntilDue.toLocaleString()} mil (${(interval.kmUntilDue * 10).toLocaleString()} km) kvar`}
                      </p>
                    </div>
                    <Badge className={getStatusColor(interval.status)}>
                      {getStatusText(interval.status)}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Service History */}
          <div className="lg:col-span-2">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-2xl font-bold text-foreground">Servicehistorik</h2>
                <p className="text-muted-foreground">Spåra alla service och reparationer</p>
              </div>
              
              <div className="flex items-center space-x-2">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Ta bort fordon
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Ta bort fordon</AlertDialogTitle>
                      <AlertDialogDescription>
                        Är du säker på att du vill ta bort detta fordon? Alla serviceposter kommer också att tas bort. Denna åtgärd kan inte ångras.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Avbryt</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDeleteVehicle} className="bg-destructive text-destructive-foreground">
                        Ta bort
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                
                <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="gradient">
                      <Plus className="mr-2 h-4 w-4" />
                      Lägg till
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-card border-border max-w-md">
                    <DialogHeader>
                      <DialogTitle>Lägg till servicepost</DialogTitle>
                      <DialogDescription>
                        Registrera en ny service eller reparation för ditt fordon.
                      </DialogDescription>
                    </DialogHeader>
                    
                    <Tabs value={entryType} onValueChange={(value) => setEntryType(value as "service" | "repair")}>
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="service">Service</TabsTrigger>
                        <TabsTrigger value="repair">Reparation</TabsTrigger>
                      </TabsList>
                      
                      <div className="space-y-4 mt-6">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="date">Datum</Label>
                            <Input
                              id="date"
                              type="date"
                              value={formData.date}
                              onChange={(e) => setFormData({...formData, date: e.target.value})}
                              className="bg-background border-border"
                            />
                          </div>
                          <div>
                            <Label htmlFor="mileage">Miltal</Label>
                            <Input
                              id="mileage"
                              type="number"
                              placeholder="50000"
                              value={formData.mileage}
                              onChange={(e) => setFormData({...formData, mileage: e.target.value})}
                              className="bg-background border-border"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <Label htmlFor="workshop">Verkstad</Label>
                          <Input
                            id="workshop"
                            placeholder="Bilservice Center"
                            value={formData.workshop}
                            onChange={(e) => setFormData({...formData, workshop: e.target.value})}
                            className="bg-background border-border"
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="comments">Kommentarer</Label>
                          <Textarea
                            id="comments"
                            placeholder="Oljebyte, bytte luftfilter..."
                            value={formData.comments}
                            onChange={(e) => setFormData({...formData, comments: e.target.value})}
                            className="bg-background border-border"
                          />
                        </div>
                        
                        <div>
                          <Label>Kvitto upload</Label>
                          <div className="mt-2 border-2 border-dashed border-border rounded-lg p-6 text-center">
                            <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground">
                              Klicka för att ladda upp kvitto
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex justify-end space-x-2">
                          <Button variant="ghost" onClick={() => setIsAddDialogOpen(false)}>
                            Avbryt
                          </Button>
                          <Button variant="gradient" onClick={handleAddEntry}>
                            Lägg till
                          </Button>
                        </div>
                      </div>
                    </Tabs>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            {/* Edit Dialog */}
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
              <DialogContent className="bg-card border-border max-w-md">
                <DialogHeader>
                  <DialogTitle>Redigera servicepost</DialogTitle>
                  <DialogDescription>
                    Uppdatera information för denna service eller reparation.
                  </DialogDescription>
                </DialogHeader>
                
                <Tabs value={entryType} onValueChange={(value) => setEntryType(value as "service" | "repair")}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="service">Service</TabsTrigger>
                    <TabsTrigger value="repair">Reparation</TabsTrigger>
                  </TabsList>
                  
                  <div className="space-y-4 mt-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="edit-date">Datum</Label>
                        <Input
                          id="edit-date"
                          type="date"
                          value={formData.date}
                          onChange={(e) => setFormData({...formData, date: e.target.value})}
                          className="bg-background border-border"
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit-mileage">Miltal</Label>
                        <Input
                          id="edit-mileage"
                          type="number"
                          placeholder="50000"
                          value={formData.mileage}
                          onChange={(e) => setFormData({...formData, mileage: e.target.value})}
                          className="bg-background border-border"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <Label htmlFor="edit-workshop">Verkstad</Label>
                      <Input
                        id="edit-workshop"
                        placeholder="Bilservice Center"
                        value={formData.workshop}
                        onChange={(e) => setFormData({...formData, workshop: e.target.value})}
                        className="bg-background border-border"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="edit-comments">Kommentarer</Label>
                      <Textarea
                        id="edit-comments"
                        placeholder="Oljebyte, bytte luftfilter..."
                        value={formData.comments}
                        onChange={(e) => setFormData({...formData, comments: e.target.value})}
                        className="bg-background border-border"
                      />
                    </div>
                    
                    <div className="flex justify-end space-x-2">
                      <Button variant="ghost" onClick={() => setIsEditDialogOpen(false)}>
                        Avbryt
                      </Button>
                      <Button variant="gradient" onClick={handleUpdateEntry}>
                        Uppdatera
                      </Button>
                    </div>
                  </div>
                </Tabs>
              </DialogContent>
            </Dialog>

            {/* Entries List */}
            {entries.length === 0 ? (
              <Card className="bg-gradient-card border-border shadow-card">
                <CardContent className="text-center py-16">
                  <div className="mx-auto h-16 w-16 bg-muted rounded-full flex items-center justify-center mb-4">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">
                    Inga serviceposter än
                  </h3>
                  <p className="text-muted-foreground mb-6">
                    Börja spåra ditt fordons underhållshistorik
                  </p>
                  <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="gradient">
                        <Plus className="mr-2 h-4 w-4" />
                        Lägg till första post
                      </Button>
                    </DialogTrigger>
                  </Dialog>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {entries.map((entry) => (
                  <Card key={entry.id} className="bg-gradient-card border-border shadow-card">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                            entry.type === "service" 
                              ? "bg-primary/10 text-primary" 
                              : "bg-amber-500/10 text-amber-400"
                          }`}>
                            {entry.type === "service" ? 
                              <Wrench className="h-5 w-5" /> : 
                              <AlertCircle className="h-5 w-5" />
                            }
                          </div>
                          <div>
                            <h3 className="font-semibold capitalize">{entry.type}</h3>
                            <p className="text-sm text-muted-foreground">
                              {entry.workshop}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="text-right">
                            <div className="flex items-center text-sm text-muted-foreground mb-1">
                              <Calendar className="h-4 w-4 mr-1" />
                              {new Date(entry.date).toLocaleDateString()}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {entry.mileage.toLocaleString()} mil ({(entry.mileage * 10).toLocaleString()} km)
                            </p>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleEditEntry(entry)}>
                                <Edit2 className="h-4 w-4 mr-2" />
                                Redigera
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => handleDeleteEntry(entry.id)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Ta bort
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </CardHeader>
                    {entry.comments && (
                      <CardContent>
                        <p className="text-sm text-muted-foreground">
                          {entry.comments}
                        </p>
                      </CardContent>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default VehicleDetail;