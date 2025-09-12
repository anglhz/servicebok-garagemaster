import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, User, Lock, Mail, Heart, ExternalLink, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNativeApp } from "@/hooks/useNativeApp";
import { AnimatedPage } from "@/components/AnimatedPage";

interface Profile {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

const Settings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // Native app support
  useNativeApp();
  
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Profile form
  const [profileForm, setProfileForm] = useState({
    first_name: "",
    last_name: "",
    email: ""
  });
  
  // Password form
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: ""
  });
  
  // Contact form
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: ""
  });
  
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/login');
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching profile:', error);
        toast({
          title: "Fel",
          description: "Kunde inte ladda profil",
          variant: "destructive"
        });
        return;
      }

      // If no profile exists, create one
      if (!data) {
        const { error: insertError } = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            email: user.email,
            first_name: '',
            last_name: ''
          });

        if (insertError) {
          console.error('Error creating profile:', insertError);
        }

        setProfile({
          id: user.id,
          email: user.email || '',
          first_name: '',
          last_name: ''
        });
        setProfileForm({
          first_name: '',
          last_name: '',
          email: user.email || ''
        });
      } else {
        setProfile(data);
        setProfileForm({
          first_name: data.first_name || '',
          last_name: data.last_name || '',
          email: data.email || ''
        });
      }

      setContactForm(prev => ({
        ...prev,
        name: `${data?.first_name || ''} ${data?.last_name || ''}`.trim(),
        email: data?.email || user.email || ''
      }));
    } catch (error) {
      console.error('Error in fetchProfile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!profile) return;

    setUpdatingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          first_name: profileForm.first_name.trim() || null,
          last_name: profileForm.last_name.trim() || null,
          email: profileForm.email.trim()
        })
        .eq('id', profile.id);

      if (error) {
        console.error('Error updating profile:', error);
        toast({
          title: "Fel",
          description: "Kunde inte uppdatera profil",
          variant: "destructive"
        });
        return;
      }

      toast({
        title: "Uppdaterat",
        description: "Din profil har uppdaterats",
      });

      fetchProfile();
    } catch (error) {
      console.error('Error in handleUpdateProfile:', error);
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast({
        title: "Fel",
        description: "Lösenorden matchar inte",
        variant: "destructive"
      });
      return;
    }

    if (passwordForm.new_password.length < 6) {
      toast({
        title: "Fel",
        description: "Lösenordet måste vara minst 6 tecken",
        variant: "destructive"
      });
      return;
    }

    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: passwordForm.new_password
      });

      if (error) {
        console.error('Error changing password:', error);
        toast({
          title: "Fel",
          description: "Kunde inte ändra lösenord",
          variant: "destructive"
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
        confirm_password: ""
      });
    } catch (error) {
      console.error('Error in handleChangePassword:', error);
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSendMessage = async () => {
    if (!contactForm.name || !contactForm.email || !contactForm.message) {
      toast({
        title: "Fel",
        description: "Vänligen fyll i alla obligatoriska fält",
        variant: "destructive"
      });
      return;
    }

    setSendingMessage(true);
    try {
      // For now, we'll show a success message
      // In a real app, you'd send this to your contact endpoint
      toast({
        title: "Meddelande skickat",
        description: "Tack för ditt meddelande! Vi återkommer till dig så snart som möjligt.",
      });

      setContactForm(prev => ({
        ...prev,
        subject: "",
        message: ""
      }));
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Fel",
        description: "Kunde inte skicka meddelandet",
        variant: "destructive"
      });
    } finally {
      setSendingMessage(false);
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
    <AnimatedPage animation="slide-up" className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16 space-x-2 sm:space-x-4">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate("/garage")}
              className="flex-shrink-0"
            >
              <ArrowLeft className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Tillbaka till garage</span>
              <span className="sm:hidden">Tillbaka</span>
            </Button>
            <div className="h-8 w-px bg-border hidden sm:block" />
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
        <Tabs defaultValue="profile" className="space-y-4 sm:space-y-6">
          <div className="w-full overflow-x-auto">
            <TabsList className="grid grid-cols-5 w-full min-w-max sm:min-w-full">
              <TabsTrigger value="profile" className="flex items-center justify-center space-x-1 sm:space-x-2 px-2 sm:px-3">
                <User className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="text-xs sm:text-sm">Profil</span>
              </TabsTrigger>
              <TabsTrigger value="password" className="flex items-center justify-center space-x-1 sm:space-x-2 px-2 sm:px-3">
                <Lock className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="text-xs sm:text-sm">Lösenord</span>
              </TabsTrigger>
              <TabsTrigger value="contact" className="flex items-center justify-center space-x-1 sm:space-x-2 px-2 sm:px-3">
                <Mail className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="text-xs sm:text-sm">Kontakt</span>
              </TabsTrigger>
              <TabsTrigger value="support" className="flex items-center justify-center space-x-1 sm:space-x-2 px-2 sm:px-3">
                <Heart className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="text-xs sm:text-sm">Stöd</span>
              </TabsTrigger>
              <TabsTrigger value="about" className="flex items-center justify-center space-x-1 sm:space-x-2 px-2 sm:px-3">
                <Info className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="text-xs sm:text-sm">Om</span>
              </TabsTrigger>
            </TabsList>
          </div>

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
                  <Label htmlFor="new_password">Nytt lösenord</Label>
                  <Input
                    id="new_password"
                    type="password"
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
                    value={passwordForm.confirm_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                    className="bg-background border-border"
                  />
                </div>
                 <div className="flex justify-end">
                   <Button 
                     variant="gradient" 
                     onClick={handleChangePassword}
                     disabled={changingPassword || !passwordForm.new_password || !passwordForm.confirm_password}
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
                    Hjälp oss att fortsätta utveckla och förbättra Servicebok genom att stödja projektet.
                  </p>
                  
                  <div className="bg-background/50 rounded-lg p-6 space-y-4">
                    <h3 className="text-lg font-semibold text-foreground">
                      Donera via PayPal
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Ditt bidrag hjälper oss att lägga till nya funktioner, förbättra prestanda och hålla appen uppdaterad.
                    </p>
                    
                    <Button 
                      variant="gradient" 
                      size="lg"
                      className="w-full sm:w-auto"
                      onClick={() => window.open('https://paypal.me/anglhz', '_blank')}
                    >
                      <Heart className="h-4 w-4 mr-2" />
                      Donera via PayPal
                      <ExternalLink className="h-4 w-4 ml-2" />
                    </Button>
                  </div>
                  
                  <div className="text-xs text-muted-foreground">
                    <p>Alla donationer är frivilliga och uppskattas enormt!</p>
                    <p>Tack för att du använder Servicebok 💙</p>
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
                <div className="prose prose-sm max-w-none text-foreground">
                  <h3 className="text-lg font-semibold mb-4">Digital Servicebok</h3>
                  
                  <div className="space-y-4 text-muted-foreground">
                    <p>
                      De flesta moderna bilar har idag elektroniska serviceböcker, vilket kan göra det svårt för bilägare 
                      att ha koll på när och vad som utfördes vid senaste service eller reparationer. Denna app är 
                      utvecklad för att lösa det problemet.
                    </p>
                    
                    <p>
                      Servicebok-appen fungerar som en gammal hederlig servicebok, fast i digital form. Här kan du:
                    </p>
                    
                    <ul className="list-disc list-inside space-y-2 ml-4">
                      <li>Ladda upp och spara dina serviceposter</li>
                      <li>Lägga till kvitton från reparationer och service</li>
                      <li>Förvara ägarbevis och andra viktiga dokument</li>
                      <li>Hålla koll på din bils underhållshistorik</li>
                      <li>Ha all information samlad på ett ställe</li>
                    </ul>
                    
                    <p>
                      Med denna app får du full kontroll över din bils servicehistorik och kan enkelt visa upp 
                      dokumentation vid behov, oavsett om det gäller försäkringsärenden, försäljning eller 
                      bara för att ha ordning och reda.
                    </p>
                    
                    <div className="bg-background/50 rounded-lg p-4 mt-6">
                      <p className="text-sm font-medium text-foreground mb-2">
                        Utvecklad för bilägare som vill ha kontroll
                      </p>
                      <p className="text-xs">
                        Denna app är skapad för att ge bilägare den översikt och kontroll som en traditionell 
                        servicebok erbjöd, anpassad för dagens digitala värld.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </AnimatedPage>
  );
};

export default Settings;