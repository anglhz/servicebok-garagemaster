import { useState, useEffect, useCallback } from "react";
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
import { ArrowLeft, Plus, Calendar, Wrench, FileText, Upload, AlertCircle, Edit2, Trash2, MoreVertical, Download, FileDown, FolderOpen } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useNativeApp } from "@/hooks/useNativeApp";
import { AnimatedPage } from "@/components/AnimatedPage";
import { FileUpload } from "@/components/FileUpload";
import { ImageViewerDialog } from "@/components/ImageViewerDialog";

// Common service items for quick selection
const SERVICE_ITEMS = [
  { id: "oljebyte", label: "Oljebyte" },
  { id: "oljefilter", label: "Oljefilter" },
  { id: "luftfilter", label: "Luftfilter" },
  { id: "kupefilter", label: "Kupéfilter" },
  { id: "tandstift", label: "Tändstift" },
  { id: "bromsvätska", label: "Bromsvätska" },
  { id: "bromsbelagg", label: "Bromsbelägg" },
  { id: "bromsskivor", label: "Bromsskivor" },
  { id: "kylvätska", label: "Kylvätska" },
  { id: "branslefilter", label: "Bränslefilter" },
  { id: "kamrem", label: "Kamrem/Kedja" },
  { id: "batteri", label: "Batteri" },
];
import { exportToPDF, exportToExcel } from "@/lib/exportUtils";
import SEO from "@/components/SEO";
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
  ownership_document_url?: string;
}
interface ServiceInterval {
  id?: string;
  name: string;
  intervalKm: number;
  intervalYears: number;
  serviceType: string;
}
interface EngineOil {
  id: string;
  vehicle_id: string;
  user_id: string;
  oil_type: string;
  volume: number;
  brand?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}
interface VehicleSpecData {
  serviceIntervals?: Array<{
    name: string;
    intervalKm?: number;
    intervalYears?: number;
    description?: string;
  }>;
  engineOils?: Array<{
    type: string;
    volume?: number;
    brand?: string;
    specification?: string;
  }>;
}

// Helpers to parse n8n vehicle-spec JSON into internal shape
const stripHtml = (s: string) => s?.replace(/<[^>]*>/g, '').trim();
const parseVehicleSpecJson = (text: string): VehicleSpecData => {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    return {};
  }
  const obj = Array.isArray(raw) ? raw[0] : raw;
  if (!obj) return {};
  const svcSrc = obj.serviceintervaller || obj.serviceIntervals || [];
  const oilSrc = obj.motorvätskor || obj.engineOils || [];
  const parseIntSafe = (s?: string) => {
    if (!s) return undefined;
    const m = s.match(/([\d\s]+)\s*mil/i);
    return m ? parseInt(m[1].replace(/\s/g, '')) : undefined;
  };
  const parseYears = (s?: string) => {
    if (!s) return undefined;
    const m = s.match(/(\d+)\s*år/i);
    return m ? parseInt(m[1]) : undefined;
  };
  const serviceIntervals = svcSrc.map((item: any) => {
    const label = item.etikett || item.label || '';
    const value = stripHtml(item["värde"] ?? item.value ?? '');
    const intervalKm = parseIntSafe(value);
    const intervalYears = parseYears(value);
    const data: any = {
      name: label
    };
    if (intervalKm) data.intervalKm = intervalKm;
    if (intervalYears) data.intervalYears = intervalYears;
    if (!intervalKm && !intervalYears) data.description = value;
    return data;
  });

  // Engine oils
  let volumeLiters: number | undefined;
  let types: string[] = [];
  oilSrc.forEach((item: any) => {
    const label = (item.etikett || '').toLowerCase();
    const value = stripHtml(item["värde"] ?? '');
    if (label.includes('volym')) {
      const num = value.replace(',', '.').match(/([0-9]+(?:\.[0-9]+)?)/);
      volumeLiters = num ? parseFloat(num[1]) : volumeLiters;
    } else if (label.includes('viskositet') || label.includes('motorolja')) {
      const parts = value.split('|').map(p => p.trim()).filter(Boolean);
      if (parts.length) types = parts;
    }
  });
  const engineOils = types.length ? types.map((t: string) => ({
    type: t,
    volume: volumeLiters
  })) : volumeLiters ? [{
    type: 'Motorolja',
    volume: volumeLiters
  }] : undefined;
  return {
    serviceIntervals,
    engineOils
  };
};
const VehicleDetail = () => {
  const {
    id
  } = useParams();
  const navigate = useNavigate();
  const {
    toast
  } = useToast();

  // SEO
  const seoTitleBase = 'Fordonsdetaljer – Servicebok';

  // Native app support
  useNativeApp();
  const [entries, setEntries] = useState<ServiceEntry[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ServiceEntry | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [formData, setFormData] = useState({
    date: "",
    type: "service" as "service" | "repair",
    mileage: "",
    workshop: "",
    comments: ""
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [selectedServiceItems, setSelectedServiceItems] = useState<string[]>([]);
  const [selectedOwnershipDoc, setSelectedOwnershipDoc] = useState<File | null>(null);
  const [uploadingOwnershipDoc, setUploadingOwnershipDoc] = useState(false);
  
  // Document section state
  const [vehicleDocuments, setVehicleDocuments] = useState<Array<{id: string; vehicle_id: string; user_id: string; document_type: string; document_url: string; document_name: string; created_at: string}>>([]);
  const [selectedDocType, setSelectedDocType] = useState<string>("agarbevis");
  const [selectedDocFile, setSelectedDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [isAddServiceIntervalDialogOpen, setIsAddServiceIntervalDialogOpen] = useState(false);
  const [customServiceIntervals, setCustomServiceIntervals] = useState<ServiceInterval[]>([]);
  const [loadingIntervals, setLoadingIntervals] = useState(false);
  const [serviceIntervalFormData, setServiceIntervalFormData] = useState({
    name: "",
    intervalKm: "",
    intervalYears: ""
  });
  const [engineOils, setEngineOils] = useState<EngineOil[]>([]);
  const [isAddEngineOilDialogOpen, setIsAddEngineOilDialogOpen] = useState(false);
  const [engineOilFormData, setEngineOilFormData] = useState({
    oil_type: "",
    volume: "",
    brand: "",
    notes: ""
  });
  const [loading, setLoading] = useState(true);
  const [loadingServices, setLoadingServices] = useState(false);
  const [loadingOils, setLoadingOils] = useState(false);
  const [vehicleSpecData, setVehicleSpecData] = useState<VehicleSpecData | null>(null);
  const [loadingSpecData, setLoadingSpecData] = useState(false);

  // Image viewer state
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
  const [currentImageTitle, setCurrentImageTitle] = useState("");
  const [currentImageFileName, setCurrentImageFileName] = useState("");
  const [currentOriginalPath, setCurrentOriginalPath] = useState("");
  const fetchServiceEntries = useCallback(async () => {
    if (!id) return;
    setLoadingServices(true);
    const {
      data,
      error
    } = await supabase.from('service_entries').select('*').eq('vehicle_id', id).order('date', {
      ascending: false
    });
    if (error) {
      console.error('Error fetching service entries:', error);
      toast({
        title: "Fel",
        description: "Kunde inte ladda servicehistorik",
        variant: "destructive"
      });
    } else {
      setEntries((data || []) as ServiceEntry[]);
    }
    setLoadingServices(false);
  }, [id, toast]);
  const fetchEngineOils = useCallback(async () => {
    if (!id) return;
    setLoadingOils(true);
    const {
      data,
      error
    } = await supabase.from('engine_oils').select('*').eq('vehicle_id', id).order('created_at', {
      ascending: false
    });
    if (error) {
      console.error('Error fetching engine oils:', error);
      toast({
        title: "Fel",
        description: "Kunde inte ladda motoroljor",
        variant: "destructive"
      });
    } else {
      setEngineOils((data || []) as EngineOil[]);
    }
    setLoadingOils(false);
  }, [id, toast]);
  const fetchServiceIntervals = useCallback(async () => {
    if (!id) return;
    setLoadingIntervals(true);
    const {
      data,
      error
    } = await supabase.from('service_intervals' as any).select('*').eq('vehicle_id', id).order('created_at', {
      ascending: false
    });
    if (error) {
      console.error('Error fetching service intervals:', error);
      toast({
        title: "Fel",
        description: "Kunde inte ladda serviceintervaller",
        variant: "destructive"
      });
    } else {
      const intervals: ServiceInterval[] = (data || []).map((item: any) => ({
        id: item.id,
        name: item.name,
        intervalKm: item.interval_km,
        intervalYears: item.interval_years,
        serviceType: item.service_type
      }));
      setCustomServiceIntervals(intervals);
    }
    setLoadingIntervals(false);
  }, [id, toast]);
  const fetchVehicleSpecData = useCallback(async () => {
    if (!vehicle?.registration_number) return;
    setLoadingSpecData(true);
    try {
      const fileName = `${vehicle.registration_number}.json`;
      console.log('Fetching vehicle spec data for:', fileName);
      const {
        data,
        error
      } = await supabase.storage.from('vehicle-specs').download(fileName);
      if (error) {
        console.error('Storage error:', error);
        setVehicleSpecData(null);
        return;
      }
      if (data) {
        const text = await data.text();
        console.log('Downloaded JSON text:', text);
        const transformed = parseVehicleSpecJson(text);
        console.log('Transformed spec data:', transformed);
        setVehicleSpecData(transformed);
        toast({
          title: "Fordonsdata laddad",
          description: "Serviceinformation har laddats"
        });
      }
    } catch (error) {
      console.error('Error fetching vehicle spec data:', error);
      setVehicleSpecData(null);
    } finally {
      setLoadingSpecData(false);
    }
  }, [vehicle?.registration_number, toast]);
  // Fetch vehicle documents
  const fetchVehicleDocuments = useCallback(async () => {
    if (!id) return;
    const { data, error } = await supabase
      .from('vehicle_documents' as any)
      .select('*')
      .eq('vehicle_id', id)
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Error fetching vehicle documents:', error);
    } else {
      setVehicleDocuments((data || []) as any);
    }
  }, [id]);

  useEffect(() => {
    const fetchVehicle = async () => {
      if (!id) return;
      setLoading(true);
      const {
        data,
        error
      } = await supabase.from('vehicles').select('*').eq('id', id).maybeSingle();
      if (error) {
        console.error('Error fetching vehicle:', error);
        toast({
          title: "Fel",
          description: "Kunde inte ladda fordonsinformation",
          variant: "destructive"
        });
      } else {
        setVehicle(data);
      }
      setLoading(false);
    };
    if (id) {
      fetchVehicle();
      fetchServiceEntries();
      fetchEngineOils();
      fetchServiceIntervals();
      fetchVehicleDocuments();
    }
  }, [id, fetchServiceEntries, fetchEngineOils, fetchServiceIntervals, fetchVehicleDocuments, toast]);


  // Fetch vehicle spec data when vehicle data is loaded
  useEffect(() => {
    if (vehicle?.registration_number) {
      fetchVehicleSpecData();
    }
  }, [vehicle?.registration_number, fetchVehicleSpecData]);

  // Use only custom intervals
  const serviceIntervals: ServiceInterval[] = customServiceIntervals;

  const seoTitle = vehicle ? `${vehicle.registration_number} – Detaljer | Servicebok` : 'Fordonsdetaljer – Servicebok';
  const seoDesc = vehicle ? `Servicehistorik och underhåll för ${vehicle.registration_number}.` : 'Visa servicehistorik och detaljer för ditt fordon.';
  const handleAddEntry = async () => {
    if (formData.date && formData.mileage && formData.workshop && id) {
      try {
        const {
          data: {
            user
          }
        } = await supabase.auth.getUser();
        if (!user) {
          toast({
            title: "Fel",
            description: "Du måste vara inloggad",
            variant: "destructive"
          });
          return;
        }
        let receiptUrl = null;

        // Upload file if selected
        if (selectedFile) {
          setUploadingFile(true);
          const fileExt = selectedFile.name.split('.').pop();
          const fileName = `${user.id}/${Date.now()}.${fileExt}`;
          const {
            error: uploadError
          } = await supabase.storage.from('receipts').upload(fileName, selectedFile);
          if (uploadError) {
            console.error('Error uploading file:', uploadError);
            toast({
              title: "Fel",
              description: "Kunde inte ladda upp kvittot",
              variant: "destructive"
            });
            setUploadingFile(false);
            return;
          }
          receiptUrl = fileName;
          setUploadingFile(false);
        }
        // Build comments with selected service items
        let finalComments = formData.comments || "";
        if (formData.type === "service" && selectedServiceItems.length > 0) {
          const serviceItemLabels = selectedServiceItems.map(id => 
            SERVICE_ITEMS.find(item => item.id === id)?.label || id
          ).join(", ");
          finalComments = serviceItemLabels + (finalComments ? "\n" + finalComments : "");
        }

        const {
          error
        } = await supabase.from('service_entries').insert({
          vehicle_id: id,
          user_id: user.id,
          type: formData.type,
          date: formData.date,
          mileage: parseInt(formData.mileage),
          workshop: formData.workshop,
          comments: finalComments || null,
          receipt_url: receiptUrl
        });
        if (error) {
          console.error('Error saving entry:', error);
          toast({
            title: "Fel",
            description: "Kunde inte spara underhållsposten",
            variant: "destructive"
          });
          return;
        }
        toast({
          title: "Sparat",
          description: "Underhållspost har lagts till"
        });
        fetchServiceEntries();
        setIsAddDialogOpen(false);
        setFormData({
          date: "",
          type: "service",
          mileage: "",
          workshop: "",
          comments: ""
        });
        setSelectedFile(null);
        setSelectedServiceItems([]);
      } catch (error) {
        console.error('Error in handleAddEntry:', error);
      }
    }
  };
  const handleEditEntry = (entry: ServiceEntry) => {
    setEditingEntry(entry);
    setFormData({
      date: entry.date,
      type: entry.type,
      mileage: entry.mileage.toString(),
      workshop: entry.workshop,
      comments: entry.comments || ""
    });
    setSelectedFile(null);
    setIsEditDialogOpen(true);
  };
  const handleUpdateEntry = async () => {
    if (!editingEntry || !formData.date || !formData.mileage || !formData.workshop) return;
    try {
      let receiptUrl = editingEntry.receipt_url;

      // Upload new file if selected
      if (selectedFile) {
        setUploadingFile(true);
        const {
          data: {
            user
          }
        } = await supabase.auth.getUser();
        if (!user) return;
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;
        const {
          error: uploadError
        } = await supabase.storage.from('receipts').upload(fileName, selectedFile);
        if (uploadError) {
          console.error('Error uploading file:', uploadError);
          toast({
            title: "Fel",
            description: "Kunde inte ladda upp kvittot",
            variant: "destructive"
          });
          setUploadingFile(false);
          return;
        }

        // Delete old receipt if it exists
        if (editingEntry.receipt_url) {
          await supabase.storage.from('receipts').remove([editingEntry.receipt_url]);
        }
        receiptUrl = fileName;
        setUploadingFile(false);
      }
      const {
        error
      } = await supabase.from('service_entries').update({
        type: formData.type,
        date: formData.date,
        mileage: parseInt(formData.mileage),
        workshop: formData.workshop,
        comments: formData.comments || null,
        receipt_url: receiptUrl
      }).eq('id', editingEntry.id);
      if (error) {
        console.error('Error updating entry:', error);
        return;
      }
      fetchServiceEntries();
      setEditingEntry(null);
      setFormData({
        date: "",
        type: "service",
        mileage: "",
        workshop: "",
        comments: ""
      });
      setSelectedFile(null);
      setIsEditDialogOpen(false);
      toast({
        title: "Uppdaterat",
        description: "Serviceposten har uppdaterats"
      });
    } catch (error) {
      console.error('Error in handleUpdateEntry:', error);
    }
  };
  const handleDeleteEntry = async (entryId: string) => {
    try {
      // Find the entry to get receipt_url
      const entryToDelete = entries.find(entry => entry.id === entryId);

      // Delete receipt file if it exists
      if (entryToDelete?.receipt_url) {
        await supabase.storage.from('receipts').remove([entryToDelete.receipt_url]);
      }
      const {
        error
      } = await supabase.from('service_entries').delete().eq('id', entryId);
      if (error) {
        console.error('Error deleting entry:', error);
        return;
      }
      fetchServiceEntries();
    } catch (error) {
      console.error('Error in handleDeleteEntry:', error);
    }
  };
  const handleDeleteVehicle = async () => {
    if (!id) return;
    const {
      error
    } = await supabase.from('vehicles').delete().eq('id', id);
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
      description: "Fordonet har tagits bort"
    });
    navigate('/garage');
  };

  // File select functions are now handled by FileUploadWithCamera component

  const getReceiptUrl = async (receiptPath: string) => {
    const {
      data
    } = await supabase.storage.from('receipts').createSignedUrl(receiptPath, 3600);
    return data?.signedUrl;
  };
  const handleViewImage = async (imagePath: string, title: string, fileName?: string) => {
    const imageUrl = await getReceiptUrl(imagePath);
    if (imageUrl) {
      setCurrentImageUrl(imageUrl);
      setCurrentImageTitle(title);
      setCurrentImageFileName(fileName || imagePath.split('/').pop() || 'image');
      setCurrentOriginalPath(imagePath);
      setIsImageViewerOpen(true);
    }
  };
  const uploadOwnershipDocument = async () => {
    if (!selectedOwnershipDoc || !id) return null;
    setUploadingOwnershipDoc(true);
    try {
      const {
        data: {
          user
        }
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Fel",
          description: "Du måste vara inloggad",
          variant: "destructive"
        });
        return null;
      }
      const fileExt = selectedOwnershipDoc.name.split('.').pop();
      const fileName = `${user.id}/ownership_${Date.now()}.${fileExt}`;
      const {
        error: uploadError
      } = await supabase.storage.from('receipts').upload(fileName, selectedOwnershipDoc);
      if (uploadError) {
        console.error('Error uploading ownership document:', uploadError);
        toast({
          title: "Fel",
          description: "Kunde inte ladda upp ägarbeviset",
          variant: "destructive"
        });
        return null;
      }
      return fileName;
    } finally {
      setUploadingOwnershipDoc(false);
    }
  };
  const handleUpdateOwnershipDocument = async () => {
    if (!selectedOwnershipDoc || !id) return;
    const newDocUrl = await uploadOwnershipDocument();
    if (!newDocUrl) return;

    // Delete old document if it exists
    if (vehicle?.ownership_document_url) {
      await supabase.storage.from('receipts').remove([vehicle.ownership_document_url]);
    }
    const {
      error
    } = await supabase.from('vehicles').update({
      ownership_document_url: newDocUrl
    }).eq('id', id);
    if (error) {
      console.error('Error updating ownership document:', error);
      toast({
        title: "Fel",
        description: "Kunde inte uppdatera ägarbeviset",
        variant: "destructive"
      });
      return;
    }
    setVehicle(prev => prev ? {
      ...prev,
      ownership_document_url: newDocUrl
    } : null);
    setSelectedOwnershipDoc(null);
    toast({
      title: "Uppdaterat",
      description: "Ägarbeviset har uppdaterats"
    });
  };
  const handleDeleteOwnershipDocument = async () => {
    if (!vehicle?.ownership_document_url || !id) return;

    // Delete file from storage
    await supabase.storage.from('receipts').remove([vehicle.ownership_document_url]);

    // Update database
    const {
      error
    } = await supabase.from('vehicles').update({
      ownership_document_url: null
    }).eq('id', id);
    if (error) {
      console.error('Error deleting ownership document:', error);
      toast({
        title: "Fel",
        description: "Kunde inte ta bort ägarbeviset",
        variant: "destructive"
      });
      return;
    }
    setVehicle(prev => prev ? {
      ...prev,
      ownership_document_url: null
    } : null);
    toast({
      title: "Borttaget",
      description: "Ägarbeviset har tagits bort"
    });
  };

  // Document section handlers
  const handleUploadDocument = async () => {
    if (!selectedDocFile || !id) return;
    setUploadingDoc(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: "Fel", description: "Du måste vara inloggad", variant: "destructive" });
        return;
      }
      const fileExt = selectedDocFile.name.split('.').pop();
      const fileName = `${user.id}/doc_${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('receipts').upload(fileName, selectedDocFile);
      if (uploadError) {
        toast({ title: "Fel", description: "Kunde inte ladda upp dokumentet", variant: "destructive" });
        return;
      }
      const { error } = await supabase.from('vehicle_documents' as any).insert({
        vehicle_id: id,
        user_id: user.id,
        document_type: selectedDocType,
        document_url: fileName,
        document_name: selectedDocFile.name,
      });
      if (error) {
        toast({ title: "Fel", description: "Kunde inte spara dokumentet", variant: "destructive" });
        return;
      }
      toast({ title: "Sparat", description: "Dokumentet har laddats upp" });
      setSelectedDocFile(null);
      fetchVehicleDocuments();
    } catch (error) {
      console.error('Error uploading document:', error);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (doc: { id: string; document_url: string }) => {
    try {
      await supabase.storage.from('receipts').remove([doc.document_url]);
      const { error } = await supabase.from('vehicle_documents' as any).delete().eq('id', doc.id);
      if (error) {
        toast({ title: "Fel", description: "Kunde inte ta bort dokumentet", variant: "destructive" });
        return;
      }
      fetchVehicleDocuments();
      toast({ title: "Borttaget", description: "Dokumentet har tagits bort" });
    } catch (error) {
      console.error('Error deleting document:', error);
    }
  };

  const docTypeLabel = (type: string) => {
    switch (type) {
      case 'agarbevis': return 'Ägarbevis';
      case 'besiktningsprotokoll': return 'Besiktningsprotokoll';
      case 'ovrigt': return 'Övrigt';
      default: return type;
    }
  };
  const handleAddServiceInterval = async () => {
    if (serviceIntervalFormData.name && serviceIntervalFormData.intervalKm && serviceIntervalFormData.intervalYears && id) {
      try {
        const {
          data: {
            user
          }
        } = await supabase.auth.getUser();
        if (!user) {
          toast({
            title: "Fel",
            description: "Du måste vara inloggad",
            variant: "destructive"
          });
          return;
        }
        const {
          error
        } = await supabase.from('service_intervals' as any).insert({
          vehicle_id: id,
          user_id: user.id,
          name: serviceIntervalFormData.name,
          interval_km: parseInt(serviceIntervalFormData.intervalKm),
          interval_years: parseInt(serviceIntervalFormData.intervalYears),
          service_type: serviceIntervalFormData.name.toLowerCase().replace(/\s+/g, '_')
        });
        if (error) {
          console.error('Error saving service interval:', error);
          toast({
            title: "Fel",
            description: "Kunde inte spara serviceintervall",
            variant: "destructive"
          });
          return;
        }
        toast({
          title: "Tillagt",
          description: "Serviceintervall har lagts till"
        });
        fetchServiceIntervals();
        setServiceIntervalFormData({
          name: "",
          intervalKm: "",
          intervalYears: ""
        });
        setIsAddServiceIntervalDialogOpen(false);
      } catch (error) {
        console.error('Error in handleAddServiceInterval:', error);
      }
    }
  };
  const handleDeleteServiceInterval = async (intervalId: string) => {
    try {
      const {
        error
      } = await supabase.from('service_intervals' as any).delete().eq('id', intervalId);
      if (error) {
        console.error('Error deleting service interval:', error);
        toast({
          title: "Fel",
          description: "Kunde inte ta bort serviceintervall",
          variant: "destructive"
        });
        return;
      }
      fetchServiceIntervals();
      toast({
        title: "Borttaget",
        description: "Serviceintervall har tagits bort"
      });
    } catch (error) {
      console.error('Error in handleDeleteServiceInterval:', error);
    }
  };
  const handleAddEngineOil = async () => {
    if (engineOilFormData.oil_type && engineOilFormData.volume && id) {
      try {
        const {
          data: {
            user
          }
        } = await supabase.auth.getUser();
        if (!user) {
          toast({
            title: "Fel",
            description: "Du måste vara inloggad",
            variant: "destructive"
          });
          return;
        }
        const {
          error
        } = await supabase.from('engine_oils').insert({
          vehicle_id: id,
          user_id: user.id,
          oil_type: engineOilFormData.oil_type,
          volume: parseFloat(engineOilFormData.volume),
          brand: engineOilFormData.brand || null,
          notes: engineOilFormData.notes || null
        });
        if (error) {
          console.error('Error saving engine oil:', error);
          toast({
            title: "Fel",
            description: "Kunde inte spara motorvätska",
            variant: "destructive"
          });
          return;
        }
        toast({
          title: "Sparat",
          description: "Motorvätska har lagts till"
        });
        fetchEngineOils();
        setIsAddEngineOilDialogOpen(false);
        setEngineOilFormData({
          oil_type: "",
          volume: "",
          brand: "",
          notes: ""
        });
      } catch (error) {
        console.error('Error in handleAddEngineOil:', error);
      }
    }
  };
  const handleDeleteEngineOil = async (oilId: string) => {
    try {
      const {
        error
      } = await supabase.from('engine_oils').delete().eq('id', oilId);
      if (error) {
        console.error('Error deleting engine oil:', error);
        return;
      }
      fetchEngineOils();
      toast({
        title: "Borttaget",
        description: "Motorvätska har tagits bort"
      });
    } catch (error) {
      console.error('Error in handleDeleteEngineOil:', error);
    }
  };
  const handleExportPDF = async () => {
    if (vehicle && entries.length > 0) {
      await exportToPDF(vehicle, entries);
      toast({
        title: "PDF Exporterad",
        description: "Servicehistoriken har exporterats till PDF"
      });
    } else {
      toast({
        title: "Ingen data att exportera",
        description: "Lägg till serviceposter för att kunna exportera",
        variant: "destructive"
      });
    }
  };
  const handleExportExcel = () => {
    if (vehicle && entries.length > 0) {
      exportToExcel(vehicle, entries);
      toast({
        title: "Excel Exporterad",
        description: "Servicehistoriken har exporterats till Excel"
      });
    } else {
      toast({
        title: "Ingen data att exportera",
        description: "Lägg till serviceposter för att kunna exportera",
        variant: "destructive"
      });
    }
  };
  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Laddar fordonsdata...</p>
        </div>
      </div>;
  }
  if (!vehicle) {
    return <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">Fordon hittades inte</h2>
          <p className="text-muted-foreground mb-4">Det begärda fordonet kunde inte hittas.</p>
          <Button onClick={() => navigate("/garage")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Tillbaka till garage
          </Button>
        </div>
      </div>;
  }
  return <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center h-auto sm:h-16 space-y-2 sm:space-y-0 sm:space-x-4 py-4 sm:py-0">
            <Button variant="ghost" size="sm" onClick={() => navigate("/garage")} className="self-start sm:self-center">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Tillbaka till garage
            </Button>
            <div className="hidden sm:block h-8 w-px bg-border" />
            <div className="flex-1 min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-foreground truncate">
                {vehicle?.registration_number || 'Laddar...'}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground truncate">
                {vehicle?.make} {vehicle?.model} {vehicle?.year ? `(${vehicle.year})` : ''}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 lg:py-8">
        <div className="flex flex-col lg:grid lg:grid-cols-3 space-y-4 lg:space-y-0 lg:gap-8">
          
          {/* Mobile: Single column layout, Desktop: Side column */}
          <div className="w-full lg:col-span-1 space-y-4 lg:space-y-6 order-2 lg:order-1 mb-6 lg:mb-0">
            
            {/* Documents Card */}
            <Card className="bg-gradient-card border-border shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <FolderOpen className="h-5 w-5 mr-2 text-primary" />
                  Dokument
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Backward compat: show legacy ownership doc if exists and no agarbevis in new table */}
                {vehicle?.ownership_document_url && !vehicleDocuments.some(d => d.document_type === 'agarbevis') && (
                  <div className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm truncate">Ägarbevis (äldre)</span>
                      <Badge variant="secondary" className="text-xs">Ägarbevis</Badge>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleViewImage(vehicle.ownership_document_url!, "Ägarbevis", `agarbevis_${vehicle.registration_number}`)}>
                        Visa
                      </Button>
                      <Button variant="ghost" size="sm" onClick={handleDeleteOwnershipDocument} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Document list */}
                {vehicleDocuments.length > 0 && (
                  <div className="space-y-2">
                    {vehicleDocuments.map(doc => (
                      <div key={doc.id} className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm truncate">{doc.document_name}</span>
                          <Badge variant="secondary" className="text-xs flex-shrink-0">{docTypeLabel(doc.document_type)}</Badge>
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                          <Button variant="ghost" size="sm" onClick={() => handleViewImage(doc.document_url, docTypeLabel(doc.document_type), doc.document_name)}>
                            Visa
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteDocument(doc)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {vehicleDocuments.length === 0 && !vehicle?.ownership_document_url && (
                  <div className="text-center text-muted-foreground">
                    <FolderOpen className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm">Inga dokument uppladdade</p>
                  </div>
                )}

                {/* Upload area */}
                <div className="space-y-3 pt-2 border-t border-border">
                  <div>
                    <Label htmlFor="doc-type" className="text-sm">Dokumenttyp</Label>
                    <Select value={selectedDocType} onValueChange={setSelectedDocType}>
                      <SelectTrigger className="bg-background border-border mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="agarbevis">Ägarbevis</SelectItem>
                        <SelectItem value="besiktningsprotokoll">Besiktningsprotokoll</SelectItem>
                        <SelectItem value="ovrigt">Övrigt</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <FileUpload
                    onFileSelect={file => setSelectedDocFile(file)}
                    selectedFile={selectedDocFile}
                    accept="image/*,.pdf"
                    label=""
                    placeholder="Ladda upp dokument"
                  />
                  {selectedDocFile && (
                    <Button variant="gradient" size="sm" onClick={handleUploadDocument} disabled={uploadingDoc} className="w-full">
                      {uploadingDoc ? "Laddar upp..." : "Spara dokument"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-card border-border shadow-card mt-6">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <AlertCircle className="h-5 w-5 mr-2 text-primary" />
                    Serviceintervaller
                  </div>
                  <Dialog open={isAddServiceIntervalDialogOpen} onOpenChange={setIsAddServiceIntervalDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-card border-border max-w-md">
                      <DialogHeader>
                        <DialogTitle>Lägg till serviceintervall</DialogTitle>
                        <DialogDescription>
                          Lägg till ett anpassat serviceintervall för ditt fordon.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="service-name">Servicetyp</Label>
                          <Input id="service-name" placeholder="t.ex. Växellådsolja" value={serviceIntervalFormData.name} onChange={e => setServiceIntervalFormData({
                          ...serviceIntervalFormData,
                          name: e.target.value
                        })} className="bg-background border-border" />
                        </div>
                        <div>
                          <Label htmlFor="service-interval">Milintervall (mil)</Label>
                          <Input id="service-interval" type="number" placeholder="t.ex. 6000" value={serviceIntervalFormData.intervalKm} onChange={e => setServiceIntervalFormData({
                          ...serviceIntervalFormData,
                          intervalKm: e.target.value
                        })} className="bg-background border-border" />
                        </div>
                        <div>
                          <Label htmlFor="service-interval-years">Årsintervall (år)</Label>
                          <Input id="service-interval-years" type="number" placeholder="t.ex. 2" value={serviceIntervalFormData.intervalYears} onChange={e => setServiceIntervalFormData({
                          ...serviceIntervalFormData,
                          intervalYears: e.target.value
                        })} className="bg-background border-border" />
                        </div>
                        <div className="flex justify-end space-x-2">
                          <Button variant="ghost" onClick={() => setIsAddServiceIntervalDialogOpen(false)}>
                            Avbryt
                          </Button>
                          <Button variant="gradient" onClick={handleAddServiceInterval} disabled={!serviceIntervalFormData.name || !serviceIntervalFormData.intervalKm || !serviceIntervalFormData.intervalYears}>
                            Lägg till
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="mb-4 p-3 bg-blue-50/50 border border-blue-200/50 rounded-lg">
                  <p className="text-xs text-blue-700 mb-1">
                    💡 <strong>Tips:</strong> Behöver du hjälp att hitta serviceintervaller för ditt fordon?
                  </p>
                  <a href={`https://www.car.info/sv-se/license-plate/S/${vehicle?.registration_number}#specs`} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:text-blue-800 underline">
                    Kolla på car.info för mer information
                  </a>
                </div>

                {/* Vehicle Spec Data from n8n */}
                {loadingSpecData ? <div className="mb-4 p-3 border rounded-lg">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary mx-auto mb-2"></div>
                    <p className="text-xs text-muted-foreground text-center">Laddar fordonsdata...</p>
                  </div> : vehicleSpecData?.serviceIntervals ? <div className="mb-4 space-y-2">
                    {vehicleSpecData.serviceIntervals.map((interval, index) => <div key={index} className="p-3 rounded-lg bg-background/50">
                        <p className="font-medium text-sm">{interval.name}</p>
                        <div className="text-xs text-muted-foreground">
                          {interval.intervalKm && <span>{interval.intervalKm} mil</span>}
                          {interval.intervalKm && interval.intervalYears && <span> • </span>}
                          {interval.intervalYears && <span>{interval.intervalYears} år</span>}
                        </div>
                        {interval.description && <p className="text-xs text-muted-foreground mt-1">{interval.description}</p>}
                      </div>)}
                  </div> : null}
                {serviceIntervals.map((interval, index) => <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-background/50">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{interval.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {interval.intervalKm.toLocaleString()} mil ({(interval.intervalKm * 10).toLocaleString()} km) / {interval.intervalYears} år
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      {interval.id && <Button variant="ghost" size="sm" onClick={() => handleDeleteServiceInterval(interval.id!)} className="h-6 w-6 p-0 hover:bg-destructive/20">
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>}
                    </div>
                  </div>)}
              </CardContent>
            </Card>

            {/* Engine Oils Card */}
            <Card className="bg-gradient-card border-border shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Wrench className="h-5 w-5 mr-2 text-primary" />
                    Motorvätskor
                  </div>
                  <Dialog open={isAddEngineOilDialogOpen} onOpenChange={setIsAddEngineOilDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-card border-border max-w-md">
                      <DialogHeader>
                        <DialogTitle>Lägg till motorvätska</DialogTitle>
                        <DialogDescription>
                          Lägg till en motorvätska för ditt fordon.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="oil-type">Typ (t.ex. 5W30, 5W20)</Label>
                          <Input id="oil-type" placeholder="5W30" value={engineOilFormData.oil_type} onChange={e => setEngineOilFormData({
                          ...engineOilFormData,
                          oil_type: e.target.value
                        })} className="bg-background border-border" />
                        </div>
                        <div>
                          <Label htmlFor="oil-volume">Volym (liter)</Label>
                          <Input id="oil-volume" type="number" step="0.1" placeholder="4.5" value={engineOilFormData.volume} onChange={e => setEngineOilFormData({
                          ...engineOilFormData,
                          volume: e.target.value
                        })} className="bg-background border-border" />
                        </div>
                        <div>
                          <Label htmlFor="oil-brand">Märke (valfritt)</Label>
                          <Input id="oil-brand" placeholder="Castrol, Shell, etc." value={engineOilFormData.brand} onChange={e => setEngineOilFormData({
                          ...engineOilFormData,
                          brand: e.target.value
                        })} className="bg-background border-border" />
                        </div>
                        <div>
                          <Label htmlFor="oil-notes">Anteckningar (valfritt)</Label>
                          <Textarea id="oil-notes" placeholder="Syntetisk olja, godkänd för BMW..." value={engineOilFormData.notes} onChange={e => setEngineOilFormData({
                          ...engineOilFormData,
                          notes: e.target.value
                        })} className="bg-background border-border" />
                        </div>
                        <div className="flex justify-end space-x-2">
                          <Button variant="ghost" onClick={() => setIsAddEngineOilDialogOpen(false)}>
                            Avbryt
                          </Button>
                          <Button variant="gradient" onClick={handleAddEngineOil} disabled={!engineOilFormData.oil_type || !engineOilFormData.volume}>
                            Lägg till
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Vehicle Spec Data from n8n */}
                {vehicleSpecData?.engineOils && <div className="mb-4 space-y-2">
                    {vehicleSpecData.engineOils.map((oil, index) => <div key={index} className="p-3 rounded-lg bg-background/50">
                        <p className="font-medium text-sm">{oil.type}</p>
                        <div className="text-xs text-muted-foreground">
                          {oil.volume && <span>{oil.volume}L</span>}
                          {oil.brand && <span> • {oil.brand}</span>}
                        </div>
                        {oil.specification && <p className="text-xs text-muted-foreground mt-1">{oil.specification}</p>}
                      </div>)}
                  </div>}

                {loadingOils ? <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto mb-2"></div>
                    <p className="text-sm text-muted-foreground">Laddar motorvätskor...</p>
                  </div> : engineOils.length === 0 && !vehicleSpecData?.engineOils ? <div className="text-center text-muted-foreground py-4">
                    <p className="text-sm">Inga motorvätskor tillagda ännu</p>
                  </div> : engineOils.map(oil => <div key={oil.id} className="flex items-center justify-between p-3 rounded-lg bg-background/50">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{oil.oil_type}</p>
                        <p className="text-xs text-muted-foreground">
                          {oil.volume}L{oil.brand && ` • ${oil.brand}`}
                        </p>
                        {oil.notes && <p className="text-xs text-muted-foreground mt-1">{oil.notes}</p>}
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteEngineOil(oil.id)} className="h-6 w-6 p-0 hover:bg-destructive/20">
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    </div>)}
              </CardContent>
            </Card>
          </div>

          {/* Service History */}
          <div className="w-full lg:col-span-2 order-1 lg:order-2">
            <div className="mb-6">
              {/* Header section with responsive layout */}
              <div className="flex flex-col gap-4">
                <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-foreground">Servicehistorik</h2>
                    <p className="text-muted-foreground">Spåra alla service och reparationer</p>
                  </div>
                  
                  {/* Desktop buttons - right side on desktop */}
                  <div className="hidden md:flex items-center space-x-2">
                    {entries.length > 0 && <>
                        <Button variant="outline" size="sm" onClick={handleExportPDF}>
                          <FileDown className="mr-2 h-4 w-4" />
                          PDF
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleExportExcel}>
                          <Download className="mr-2 h-4 w-4" />
                          Excel
                        </Button>
                      </>}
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
                    
                    <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
                      setIsAddDialogOpen(open);
                      if (!open) setSelectedServiceItems([]);
                    }}>
                      <DialogTrigger asChild>
                        <Button variant="gradient">
                          <Plus className="mr-2 h-4 w-4" />
                          Lägg till
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="bg-card border-border max-w-md max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Lägg till servicepost</DialogTitle>
                          <DialogDescription>
                            Registrera en ny service eller reparation för ditt fordon.
                          </DialogDescription>
                        </DialogHeader>
                    
                    <Tabs value={formData.type} onValueChange={value => setFormData({
                        ...formData,
                        type: value as "service" | "repair"
                      })}>
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="service">Service</TabsTrigger>
                        <TabsTrigger value="repair">Reparation</TabsTrigger>
                      </TabsList>
                          
                          <div className="space-y-4 mt-6">
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="date">Datum</Label>
                                <Input id="date" type="date" value={formData.date} onChange={e => setFormData({
                                ...formData,
                                date: e.target.value
                              })} className="bg-background border-border" />
                              </div>
                              <div>
                                <Label htmlFor="mileage">Miltal</Label>
                                <Input id="mileage" type="number" placeholder="50000" value={formData.mileage} onChange={e => setFormData({
                                ...formData,
                                mileage: e.target.value
                              })} className="bg-background border-border" />
                              </div>
                            </div>
                            
                            <div>
                              <Label htmlFor="workshop">Verkstad</Label>
                              <Input id="workshop" placeholder="Bilservice Center" value={formData.workshop} onChange={e => setFormData({
                              ...formData,
                              workshop: e.target.value
                            })} className="bg-background border-border" />
                            </div>
                            
                            {/* Service items checkboxes - only show for service type */}
                            {formData.type === "service" && (
                              <div>
                                <Label className="mb-3 block">Utförda åtgärder</Label>
                                <div className="grid grid-cols-2 gap-2 p-3 bg-background rounded-lg border border-border">
                                  {SERVICE_ITEMS.map((item) => (
                                    <div key={item.id} className="flex items-center space-x-2">
                                      <Checkbox
                                        id={`service-${item.id}`}
                                        checked={selectedServiceItems.includes(item.id)}
                                        onCheckedChange={(checked) => {
                                          if (checked) {
                                            setSelectedServiceItems([...selectedServiceItems, item.id]);
                                          } else {
                                            setSelectedServiceItems(selectedServiceItems.filter(i => i !== item.id));
                                          }
                                        }}
                                      />
                                      <label
                                        htmlFor={`service-${item.id}`}
                                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                                      >
                                        {item.label}
                                      </label>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            
                            <div>
                              <Label htmlFor="comments">Övriga kommentarer</Label>
                              <Textarea id="comments" placeholder="Andra anmärkningar..." value={formData.comments} onChange={e => setFormData({
                              ...formData,
                              comments: e.target.value
                            })} className="bg-background border-border" />
                            </div>
                            
                            <FileUpload onFileSelect={file => setSelectedFile(file)} selectedFile={selectedFile} accept="image/*,.pdf" label="Kvitto" placeholder="Ladda upp kvitto" />
                            
                            <div className="flex justify-end space-x-2">
                              <Button variant="ghost" onClick={() => setIsAddDialogOpen(false)}>
                                Avbryt
                              </Button>
                              <Button variant="gradient" onClick={handleAddEntry} disabled={uploadingFile}>
                                {uploadingFile ? "Laddar upp..." : "Lägg till"}
                              </Button>
                            </div>
                          </div>
                        </Tabs>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
                
                {/* Mobile buttons - shown only on mobile below the text */}
                <div className="flex md:hidden flex-wrap items-center gap-2">
                  {entries.length > 0 && <>
                      <Button variant="outline" size="sm" onClick={handleExportPDF}>
                        <FileDown className="mr-2 h-4 w-4" />
                        PDF
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleExportExcel}>
                        <Download className="mr-2 h-4 w-4" />
                        Excel
                      </Button>
                    </>}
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
                  </Dialog>
                </div>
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
                
                <Tabs value={formData.type} onValueChange={value => setFormData({
                ...formData,
                type: value as "service" | "repair"
              })}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="service">Service</TabsTrigger>
                    <TabsTrigger value="repair">Reparation</TabsTrigger>
                  </TabsList>
                  
                  <div className="space-y-4 mt-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="edit-date">Datum</Label>
                        <Input id="edit-date" type="date" value={formData.date} onChange={e => setFormData({
                        ...formData,
                        date: e.target.value
                      })} className="bg-background border-border" />
                      </div>
                      <div>
                        <Label htmlFor="edit-mileage">Miltal</Label>
                        <Input id="edit-mileage" type="number" placeholder="50000" value={formData.mileage} onChange={e => setFormData({
                        ...formData,
                        mileage: e.target.value
                      })} className="bg-background border-border" />
                      </div>
                    </div>
                    
                    <div>
                      <Label htmlFor="edit-workshop">Verkstad</Label>
                      <Input id="edit-workshop" placeholder="Bilservice Center" value={formData.workshop} onChange={e => setFormData({
                      ...formData,
                      workshop: e.target.value
                    })} className="bg-background border-border" />
                    </div>
                    
                    <div>
                      <Label htmlFor="edit-comments">Kommentarer</Label>
                      <Textarea id="edit-comments" placeholder="Oljebyte, bytte luftfilter..." value={formData.comments} onChange={e => setFormData({
                      ...formData,
                      comments: e.target.value
                    })} className="bg-background border-border" />
                    </div>
                    <FileUpload onFileSelect={file => setSelectedFile(file)} selectedFile={selectedFile} accept="image/*,.pdf" label="Kvitto" placeholder={editingEntry?.receipt_url ? "Nytt kvitto (ersätter nuvarande)" : "Ladda upp kvitto"} />
                    
                    <div className="flex justify-end space-x-2">
                      <Button variant="ghost" onClick={() => setIsEditDialogOpen(false)}>
                        Avbryt
                      </Button>
                            <Button variant="gradient" onClick={handleUpdateEntry} disabled={uploadingFile}>
                              {uploadingFile ? "Laddar upp..." : "Uppdatera"}
                            </Button>
                    </div>
                  </div>
                </Tabs>
              </DialogContent>
            </Dialog>

            {/* Entries List */}
            {loadingServices ? <Card className="bg-gradient-card border-border shadow-card">
                <CardContent className="text-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Laddar servicehistorik...</p>
                </CardContent>
              </Card> : entries.length === 0 ? <Card className="bg-gradient-card border-border shadow-card">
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
              </Card> : <div className="space-y-4 my-[20px]">
                {entries.map(entry => <Card key={entry.id} className="bg-gradient-card border-border shadow-card">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${entry.type === "service" ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-400"}`}>
                            {entry.type === "service" ? <Wrench className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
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
                            {entry.receipt_url && <Button variant="ghost" size="sm" className="mt-1 p-0 h-auto text-xs" onClick={() => handleViewImage(entry.receipt_url!, `Kvitto - ${entry.workshop}`, `kvitto_${entry.date}_${entry.workshop.replace(/\s+/g, '_')}`)}>
                                📄 Visa kvitto
                              </Button>}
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
                              <DropdownMenuItem onClick={() => handleDeleteEntry(entry.id)} className="text-destructive focus:text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Ta bort
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </CardHeader>
                    {entry.comments && <CardContent className="my-0">
                        <p className="text-sm text-muted-foreground">
                          {entry.comments}
                        </p>
                      </CardContent>}
                  </Card>)}
              </div>}
          </div>
        </div>
      </main>
      
      {/* Image Viewer Dialog */}
      <ImageViewerDialog isOpen={isImageViewerOpen} onClose={() => setIsImageViewerOpen(false)} imageUrl={currentImageUrl} title={currentImageTitle} fileName={currentImageFileName} originalPath={currentOriginalPath} />
    </div>;
};
export default VehicleDetail;