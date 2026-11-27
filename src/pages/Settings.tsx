import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/db";
import { DemoBanner } from "@/components/DemoBanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Drawer, DrawerContent, DrawerTrigger } from "@/components/ui/drawer";
import {
  ArrowLeft,
  User,
  Lock,
  Mail,
  Heart,
  ExternalLink,
  Info,
  Menu,
  Star,
  Share2,
  Coffee,
  Pizza,
  DollarSign,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNativeApp } from "@/hooks/useNativeApp";
import { useIsMobile } from "@/hooks/use-mobile";
import { AnimatedPage } from "@/components/AnimatedPage";
import SEO from "@/components/SEO";
import { profileSchema, passwordChangeSchema, sanitizeInput, formatValidationErrors } from "@/lib/validation";
import { generalRateLimiter } from "@/lib/security";

interface Profile {
  id: string;
  first_name?: string;
  last_name?: string;
}

const Settings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Native app support
  useNativeApp();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("profile");

  // Menu items for navigation
  const menuItems = [
    { id: "profile", label: "Profil", icon: User },
    { id: "password", label: "Lösenord", icon: Lock },
    { id: "contact", label: "Kontakt", icon: Mail },
    { id: "support", label: "Stöd", icon: Heart },
    { id: "about", label: "Om", icon: Info },
  ];

  // Profile form
  const [profileForm, setProfileForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
  });

  // Password form
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });

  // Contact form
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/login");
        return;
      }

      const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

      if (error && error.code !== "PGRST116") {
        console.error("Error fetching profile:", error);
        toast({
          title: "Fel",
          description: "Kunde inte ladda profil",
          variant: "destructive",
        });
        return;
      }

      // If no profile exists, create one
      if (!data) {
        const { error: insertError } = await supabase.from("profiles").insert({
          id: user.id,
          first_name: "",
          last_name: "",
        });

        if (insertError) {
          console.error("Error creating profile:", insertError);
        }

        setProfile({
          id: user.id,
          first_name: "",
          last_name: "",
        });
        setProfileForm({
          first_name: "",
          last_name: "",
          email: user.email || "",
        });
      } else {
        setProfile(data);
        setProfileForm({
          first_name: data.first_name || "",
          last_name: data.last_name || "",
          email: user.email || "",
        });
      }

      setContactForm((prev) => ({
        ...prev,
        name: `${data?.first_name || ""} ${data?.last_name || ""}`.trim(),
        email: user.email || "",
      }));
    } catch (error) {
      console.error("Error in fetchProfile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!profile) return;

    // Rate limiting check
    if (generalRateLimiter.isRateLimited(`profile_update_${profile.id}`)) {
      toast({
        title: "För många försök",
        description: "Vänta en stund innan du försöker igen",
        variant: "destructive",
      });
      return;
    }

    // Sanitize and validate inputs
    const sanitizedData = {
      first_name: sanitizeInput(profileForm.first_name),
      last_name: sanitizeInput(profileForm.last_name),
      email: profileForm.email.trim().toLowerCase(),
    };

    const validationResult = profileSchema.safeParse(sanitizedData);
    if (!validationResult.success) {
      toast({
        title: "Valideringsfel",
        description: formatValidationErrors(validationResult.error),
        variant: "destructive",
      });
      return;
    }

    setUpdatingProfile(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          first_name: validationResult.data.first_name || null,
          last_name: validationResult.data.last_name || null,
        })
        .eq("id", profile.id);

      if (error) {
        toast({
          title: "Fel",
          description: "Kunde inte uppdatera profil",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Uppdaterat",
        description: "Din profil har uppdaterats",
      });

      fetchProfile();
    } catch (error) {
      toast({
        title: "Fel",
        description: "Ett oväntat fel uppstod",
        variant: "destructive",
      });
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    // Rate limiting check
    if (generalRateLimiter.isRateLimited(`password_change_${profile?.id}`)) {
      toast({
        title: "För många försök",
        description: "Vänta en stund innan du försöker igen",
        variant: "destructive",
      });
      return;
    }

    // Validate password using strong password schema
    const validationResult = passwordChangeSchema.safeParse({
      currentPassword: passwordForm.current_password,
      newPassword: passwordForm.new_password,
      confirmPassword: passwordForm.confirm_password,
    });

    if (!validationResult.success) {
      toast({
        title: "Valideringsfel",
        description: formatValidationErrors(validationResult.error),
        variant: "destructive",
      });
      return;
    }

    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: validationResult.data.newPassword,
      });

      if (error) {
        toast({
          title: "Fel",
          description: "Kunde inte ändra lösenord",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Uppdaterat",
        description: "Ditt lösenord har ändrats",
      });

      setPasswordForm({
        current_password: "",
        new_password: "",
        confirm_password: "",
      });
    } catch (error) {
      toast({
        title: "Fel",
        description: "Ett oväntat fel uppstod",
        variant: "destructive",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSendMessage = async () => {
    if (!contactForm.name || !contactForm.email || !contactForm.message) {
      toast({
        title: "Fel",
        description: "Vänligen fyll i alla obligatoriska fält",
        variant: "destructive",
      });
      return;
    }

    // Basic client-side validation (server-side is more thorough)
    if (contactForm.name.length < 2) {
      toast({
        title: "Fel",
        description: "Namnet måste vara minst 2 tecken",
        variant: "destructive",
      });
      return;
    }

    if (contactForm.message.length < 10) {
      toast({
        title: "Fel",
        description: "Meddelandet måste vara minst 10 tecken",
        variant: "destructive",
      });
      return;
    }

    setSendingMessage(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-contact-email", {
        body: {
          name: contactForm.name,
          email: contactForm.email,
          subject: contactForm.subject || "Kontakt från Servicebok",
          message: contactForm.message,
        },
      });

      if (error) {
        console.error("Error sending message:", error);

        // Handle specific error types
        if (error.message && error.message.includes("Too many requests")) {
          toast({
            title: "För många försök",
            description: "Du har skickat för många meddelanden. Vänta en stund innan du försöker igen.",
            variant: "destructive",
          });
        } else if (error.message && error.message.includes("Validation failed")) {
          toast({
            title: "Fel i formuläret",
            description: "Kontrollera att alla fält är korrekt ifyllda och försök igen.",
            variant: "destructive",
          });
        } else if (error.message && error.message.includes("Request too large")) {
          toast({
            title: "Meddelandet är för stort",
            description: "Förkorta ditt meddelande och försök igen.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Fel",
            description: "Kunde inte skicka meddelandet. Försök igen senare.",
            variant: "destructive",
          });
        }
        return;
      }

      // Check if the response indicates success
      if (data && !data.success) {
        console.error("Function returned error:", data.error);

        // Handle function-level errors
        if (data.error && data.error.includes("Too many requests")) {
          toast({
            title: "För många försök",
            description: "Du har skickat för många meddelanden. Vänta en stund innan du försöker igen.",
            variant: "destructive",
          });
        } else if (data.error && data.error.includes("Validation failed")) {
          toast({
            title: "Fel i formuläret",
            description: "Kontrollera att alla fält är korrekt ifyllda och försök igen.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Fel",
            description: data.error || "Kunde inte skicka meddelandet",
            variant: "destructive",
          });
        }
        return;
      }

      toast({
        title: "Meddelande skickat",
        description: "Tack för ditt meddelande! Vi återkommer till dig så snart som möjligt.",
      });

      setContactForm((prev) => ({
        ...prev,
        subject: "",
        message: "",
      }));
    } catch (error: any) {
      console.error("Error sending message:", error);

      // Handle network/connection errors
      if (error.message && error.message.includes("Failed to fetch")) {
        toast({
          title: "Anslutningsfel",
          description: "Kontrollera din internetanslutning och försök igen.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Fel",
          description: "Kunde inte skicka meddelandet. Försök igen senare.",
          variant: "destructive",
        });
      }
    } finally {
      setSendingMessage(false);
    }
  };

  const handleMenuItemClick = (itemId: string) => {
    setActiveTab(itemId);
    setDrawerOpen(false);
  };

  const handleSupportAction = (type: "star" | "share" | "coffee" | "pizza" | "monthly") => {
    switch (type) {
      case "star":
        // Open app store or show rating dialog
        toast({
          title: "Tack för ditt stöd!",
          description: "Det betyder mycket för oss ⭐",
        });
        break;
      case "share":
        // Share the app
        if (navigator.share) {
          navigator.share({
            title: "Servicebok - Fordonservice Spårare",
            text: "Kolla in denna fantastiska app för att spåra din fordons servicehistorik!",
            url: window.location.origin,
          });
        } else {
          // Fallback to copy to clipboard
          navigator.clipboard.writeText(window.location.origin);
          toast({
            title: "Länk kopierad",
            description: "App-länken har kopierats till urklipp",
          });
        }
        break;
      case "coffee":
      case "pizza":
      case "monthly":
        // Here you would integrate with a payment provider like Stripe
        toast({
          title: "Tack för ditt stöd!",
          description: "Betalningsfunktion kommer snart...",
        });
        break;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Laddar inställningar...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <SEO title="Inställningar – Servicebok" description="Hantera konto, profil och app-inställningar i Servicebok." />
      <AnimatedPage animation="slide-up" className="min-h-screen bg-background">
        <DemoBanner />
        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center h-16 space-x-2 sm:space-x-4">
              <Button variant="ghost" size="sm" onClick={() => navigate("/garage")} className="flex-shrink-0">
                <ArrowLeft className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Tillbaka till garage</span>
                <span className="sm:hidden">Tillbaka</span>
              </Button>
              <div className="min-w-0 flex-1">
                <h1 className="text-lg sm:text-xl font-bold text-foreground truncate">Inställningar</h1>
                <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">
                  Hantera ditt konto och preferenser
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
          {isMobile ? (
            // Mobile: Hamburger Menu + Content
            <div className="space-y-4">
              {/* Mobile Menu Button */}
              <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
                <DrawerTrigger asChild>
                  <Button variant="outline" className="w-full flex items-center justify-center space-x-2">
                    <Menu className="h-4 w-4" />
                    <span>{menuItems.find((item) => item.id === activeTab)?.label || "Meny"}</span>
                  </Button>
                </DrawerTrigger>
                <DrawerContent>
                  <div className="p-4 space-y-2">
                    {menuItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Button
                          key={item.id}
                          variant={activeTab === item.id ? "default" : "ghost"}
                          className="w-full flex items-center justify-start space-x-2"
                          onClick={() => handleMenuItemClick(item.id)}
                        >
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </Button>
                      );
                    })}
                  </div>
                </DrawerContent>
              </Drawer>

              {/* Mobile Content - Profile */}
              {activeTab === "profile" && (
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <User className="h-5 w-5" />
                      <span>Profilinformation</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="first_name">Förnamn</Label>
                        <Input
                          id="first_name"
                          value={profileForm.first_name}
                          onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                      <div>
                        <Label htmlFor="last_name">Efternamn</Label>
                        <Input
                          id="last_name"
                          value={profileForm.last_name}
                          onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="email">E-post</Label>
                      <Input
                        id="email"
                        type="email"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="gradient"
                        onClick={handleUpdateProfile}
                        disabled={updatingProfile}
                        className="w-full"
                      >
                        {updatingProfile ? "Sparar..." : "Spara ändringar"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Mobile Content - Password */}
              {activeTab === "password" && (
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Lock className="h-5 w-5" />
                      <span>Ändra lösenord</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="current_password">Nuvarande lösenord</Label>
                      <Input
                        id="current_password"
                        type="password"
                        autoComplete="current-password"
                        value={passwordForm.current_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div>
                      <Label htmlFor="new_password">Nytt lösenord</Label>
                      <Input
                        id="new_password"
                        type="password"
                        autoComplete="new-password"
                        value={passwordForm.new_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div>
                      <Label htmlFor="confirm_password">Bekräfta nytt lösenord</Label>
                      <Input
                        id="confirm_password"
                        type="password"
                        autoComplete="new-password"
                        value={passwordForm.confirm_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="gradient"
                        onClick={handleChangePassword}
                        disabled={
                          changingPassword ||
                          !passwordForm.current_password ||
                          !passwordForm.new_password ||
                          !passwordForm.confirm_password
                        }
                        className="w-full"
                      >
                        {changingPassword ? "Ändrar..." : "Ändra lösenord"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Mobile Content - Contact */}
              {activeTab === "contact" && (
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Mail className="h-5 w-5" />
                      <span>Kontakta oss</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="contact_name">Namn *</Label>
                        <Input
                          id="contact_name"
                          value={contactForm.name}
                          onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                      <div>
                        <Label htmlFor="contact_email">E-post *</Label>
                        <Input
                          id="contact_email"
                          type="email"
                          value={contactForm.email}
                          onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="contact_subject">Ämne</Label>
                      <Input
                        id="contact_subject"
                        value={contactForm.subject}
                        onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div>
                      <Label htmlFor="contact_message">Meddelande *</Label>
                      <Textarea
                        id="contact_message"
                        rows={4}
                        value={contactForm.message}
                        onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                        className="bg-background border-border"
                        placeholder="Beskriv ditt meddelande..."
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="gradient"
                        onClick={handleSendMessage}
                        disabled={sendingMessage || !contactForm.name || !contactForm.email || !contactForm.message}
                        className="w-full"
                      >
                        {sendingMessage ? "Skickar..." : "Skicka meddelande"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Mobile Content - Support */}
              {activeTab === "support" && (
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Heart className="h-5 w-5" />
                      <span>Stöd utvecklingen</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-4">
                      <p className="text-muted-foreground">
                        Gillar du denna app? Hjälp oss att fortsätta utveckla den!
                      </p>
                      <div className="grid grid-cols-1 gap-3">
                        <Button
                          variant="outline"
                          className="w-full flex items-center space-x-2"
                          onClick={() => handleSupportAction("star")}
                        >
                          <Star className="h-4 w-4" />
                          <span>Ge oss en stjärna ⭐</span>
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full flex items-center space-x-2"
                          onClick={() => handleSupportAction("share")}
                        >
                          <Share2 className="h-4 w-4" />
                          <span>Dela med vänner</span>
                        </Button>
                      </div>
                    </div>
                    <div className="border-t border-border pt-6">
                      <h3 className="font-semibold mb-2">Stöd oss ekonomiskt</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Ditt stöd hjälper oss att hålla appen kostnadsfri och utveckla nya funktioner.
                      </p>
                      <div className="grid grid-cols-1 gap-3">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full flex items-center space-x-2"
                          onClick={() => handleSupportAction("coffee")}
                        >
                          <Coffee className="h-4 w-4" />
                          <span>Köp en kaffe - 30 kr</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full flex items-center space-x-2"
                          onClick={() => handleSupportAction("pizza")}
                        >
                          <Pizza className="h-4 w-4" />
                          <span>Köp en pizza - 100 kr</span>
                        </Button>
                        <Button
                          variant="gradient"
                          size="sm"
                          className="w-full flex items-center space-x-2"
                          onClick={() => handleSupportAction("monthly")}
                        >
                          <DollarSign className="h-4 w-4" />
                          <span>Månadsvis stöd - 50 kr</span>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Mobile Content - About */}
              {activeTab === "about" && (
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Info className="h-5 w-5" />
                      <span>Om appen</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-4">
                      <div className="text-6xl">🚗</div>
                      <div>
                        <h2 className="text-2xl font-bold">Garage Manager</h2>
                        <p className="text-muted-foreground">Version 1.0.0</p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        En enkel och effektiv app för att hantera dina fordon, service och underhåll. Utvecklad med
                        kärlek för bilentusiaster.
                      </p>
                    </div>

                    <div className="border-t border-border pt-6 space-y-4">
                      <div>
                        <h3 className="font-semibold mb-2">Funktioner</h3>
                        <ul className="text-sm text-muted-foreground space-y-1 pl-4">
                          <li>• Hantera flera fordon</li>
                          <li>• Spåra service och underhåll</li>
                          <li>• Exportera data till Excel/PDF</li>
                          <li>• Säker molnlagring</li>
                          <li>• Fungerar offline</li>
                        </ul>
                      </div>

                      <div>
                        <h3 className="font-semibold mb-2">Utvecklad med</h3>
                        <div className="flex flex-wrap gap-2">
                          <span className="px-2 py-1 bg-muted rounded text-xs">React</span>
                          <span className="px-2 py-1 bg-muted rounded text-xs">TypeScript</span>
                          <span className="px-2 py-1 bg-muted rounded text-xs">Supabase</span>
                          <span className="px-2 py-1 bg-muted rounded text-xs">Tailwind CSS</span>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-border pt-6 text-center">
                      <p className="text-xs text-muted-foreground">
                        © 2024 Garage Manager. Alla rättigheter förbehållna.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            // Desktop: Original Tabs Layout
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4 sm:space-y-6">
              <TabsList className="grid grid-cols-5 w-full">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <TabsTrigger key={item.id} value={item.id} className="flex items-center justify-center space-x-2">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              {/* Profile Tab */}
              <TabsContent value="profile">
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <User className="h-5 w-5" />
                      <span>Profilinformation</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="first_name_desktop">Förnamn</Label>
                        <Input
                          id="first_name_desktop"
                          value={profileForm.first_name}
                          onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                      <div>
                        <Label htmlFor="last_name_desktop">Efternamn</Label>
                        <Input
                          id="last_name_desktop"
                          value={profileForm.last_name}
                          onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="email_desktop">E-post</Label>
                      <Input
                        id="email_desktop"
                        type="email"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="gradient"
                        onClick={handleUpdateProfile}
                        disabled={updatingProfile}
                        className="w-full sm:w-auto"
                      >
                        {updatingProfile ? "Sparar..." : "Spara ändringar"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Password Tab */}
              <TabsContent value="password">
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Lock className="h-5 w-5" />
                      <span>Ändra lösenord</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="current_password_desktop">Nuvarande lösenord</Label>
                      <Input
                        id="current_password_desktop"
                        type="password"
                        autoComplete="current-password"
                        value={passwordForm.current_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div>
                      <Label htmlFor="new_password_desktop">Nytt lösenord</Label>
                      <Input
                        id="new_password_desktop"
                        type="password"
                        autoComplete="new-password"
                        value={passwordForm.new_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div>
                      <Label htmlFor="confirm_password_desktop">Bekräfta nytt lösenord</Label>
                      <Input
                        id="confirm_password_desktop"
                        type="password"
                        autoComplete="new-password"
                        value={passwordForm.confirm_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="gradient"
                        onClick={handleChangePassword}
                        disabled={
                          changingPassword ||
                          !passwordForm.current_password ||
                          !passwordForm.new_password ||
                          !passwordForm.confirm_password
                        }
                        className="w-full sm:w-auto"
                      >
                        {changingPassword ? "Ändrar..." : "Ändra lösenord"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Contact Tab */}
              <TabsContent value="contact">
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Mail className="h-5 w-5" />
                      <span>Kontakta oss</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="contact_name_desktop">Namn *</Label>
                        <Input
                          id="contact_name_desktop"
                          value={contactForm.name}
                          onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                      <div>
                        <Label htmlFor="contact_email_desktop">E-post *</Label>
                        <Input
                          id="contact_email_desktop"
                          type="email"
                          value={contactForm.email}
                          onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                          className="bg-background border-border"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="contact_subject_desktop">Ämne</Label>
                      <Input
                        id="contact_subject_desktop"
                        value={contactForm.subject}
                        onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                        className="bg-background border-border"
                      />
                    </div>
                    <div>
                      <Label htmlFor="contact_message_desktop">Meddelande *</Label>
                      <Textarea
                        id="contact_message_desktop"
                        rows={4}
                        value={contactForm.message}
                        onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                        className="bg-background border-border"
                        placeholder="Beskriv ditt meddelande..."
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        variant="gradient"
                        onClick={handleSendMessage}
                        disabled={sendingMessage || !contactForm.name || !contactForm.email || !contactForm.message}
                        className="w-full sm:w-auto"
                      >
                        {sendingMessage ? "Skickar..." : "Skicka meddelande"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Support Tab */}
              <TabsContent value="support">
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Heart className="h-5 w-5" />
                      <span>Stöd utvecklingen</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-4">
                      <p className="text-muted-foreground">
                        Gillar du denna app? Hjälp oss att fortsätta utveckla den!
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Button
                          variant="outline"
                          className="w-full flex items-center space-x-2"
                          onClick={() => handleSupportAction("star")}
                        >
                          <Star className="h-4 w-4" />
                          <span>Ge oss en stjärna ⭐</span>
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full flex items-center space-x-2"
                          onClick={() => handleSupportAction("share")}
                        >
                          <Share2 className="h-4 w-4" />
                          <span>Dela med vänner</span>
                        </Button>
                      </div>
                    </div>
                    <div className="border-t border-border pt-6">
                      <h3 className="font-semibold mb-2">Stöd oss ekonomiskt</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Ditt stöd hjälper oss att hålla appen kostnadsfri och utveckla nya funktioner.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full flex items-center justify-center space-x-2"
                          onClick={() => handleSupportAction("coffee")}
                        >
                          <Coffee className="h-4 w-4" />
                          <span>Köp en kaffe - 30 kr</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full flex items-center justify-center space-x-2"
                          onClick={() => handleSupportAction("pizza")}
                        >
                          <Pizza className="h-4 w-4" />
                          <span>Köp en pizza - 100 kr</span>
                        </Button>
                        <Button
                          variant="gradient"
                          size="sm"
                          className="w-full flex items-center justify-center space-x-2"
                          onClick={() => handleSupportAction("monthly")}
                        >
                          <DollarSign className="h-4 w-4" />
                          <span>Månadsvis stöd - 50 kr</span>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* About Tab */}
              <TabsContent value="about">
                <Card className="bg-gradient-card border-border shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Info className="h-5 w-5" />
                      <span>Om appen</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-center space-y-4">
                      <div className="text-6xl">🚗</div>
                      <div>
                        <h2 className="text-2xl font-bold">Garage Manager</h2>
                        <p className="text-muted-foreground">Version 1.0.0</p>
                      </div>
                      <p className="text-sm text-muted-foreground max-w-md mx-auto">
                        En enkel och effektiv app för att hantera dina fordon, service och underhåll. Utvecklad med
                        kärlek för bilentusiaster.
                      </p>
                    </div>

                    <div className="border-t border-border pt-6 space-y-4">
                      <div>
                        <h3 className="font-semibold mb-2">Funktioner</h3>
                        <ul className="text-sm text-muted-foreground space-y-1 pl-4">
                          <li>• Hantera flera fordon</li>
                          <li>• Spåra service och underhåll</li>
                          <li>• Exportera data till Excel/PDF</li>
                          <li>• Säker molnlagring</li>
                          <li>• Fungerar offline</li>
                        </ul>
                      </div>

                      <div>
                        <h3 className="font-semibold mb-2">Utvecklad med</h3>
                        <div className="flex flex-wrap gap-2">
                          <span className="px-2 py-1 bg-muted rounded text-xs">React</span>
                          <span className="px-2 py-1 bg-muted rounded text-xs">TypeScript</span>
                          <span className="px-2 py-1 bg-muted rounded text-xs">Supabase</span>
                          <span className="px-2 py-1 bg-muted rounded text-xs">Tailwind CSS</span>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-border pt-6 text-center">
                      <p className="text-xs text-muted-foreground">
                        © 2024 Garage Manager. Alla rättigheter förbehållna.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </main>
      </AnimatedPage>
    </>
  );
};

export default Settings;
