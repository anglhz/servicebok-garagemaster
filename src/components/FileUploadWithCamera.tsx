import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Camera, X, Check, AlertTriangle } from "lucide-react";
import { fileUploadSchema } from "@/lib/validation";
import { logSecureError } from "@/lib/security";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

interface FileUploadWithCameraProps {
  onFileSelect: (file: File) => void;
  selectedFile: File | null;
  accept?: string;
  label: string;
  placeholder?: string;
  className?: string;
}

export const FileUploadWithCamera = ({ 
  onFileSelect, 
  selectedFile, 
  accept = "image/*,.pdf", 
  label,
  placeholder = "Klicka för att ladda upp eller fotografera",
  className = ""
}: FileUploadWithCameraProps) => {
  const { toast } = useToast();
  const [showCamera, setShowCamera] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        } 
      });
      setStream(mediaStream);
      setShowCamera(true);
      
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      }, 100);
    } catch (error) {
      console.error('Error accessing camera:', error);
      fileInputRef.current?.click();
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setShowCamera(false);
  };

  const validateFile = (file: File): boolean => {
    try {
      fileUploadSchema.parse({ file });
      setValidationError(null);
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessage = error.issues[0]?.message || 'Ogiltig fil';
        setValidationError(errorMessage);
        toast({
          title: "Filvalidering misslyckades",
          description: errorMessage,
          variant: "destructive",
        });
      }
      return false;
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (!context) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
          if (validateFile(file)) {
            onFileSelect(file);
            stopCamera();
          }
        }
      }, 'image/jpeg', 0.8);
    } catch (error) {
      logSecureError(error, 'capturePhoto');
      toast({
        title: "Fel vid fotografering",
        description: "Kunde inte ta foto. Försök igen.",
        variant: "destructive",
      });
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (validateFile(file)) {
        onFileSelect(file);
      }
    }
    // Reset input value to allow selecting the same file again
    event.target.value = "";
  };

  return (
    <div className={className}>
      <label className="block text-sm font-medium mb-2">{label}</label>
      
      <div className="space-y-3">
        {/* File upload area */}
        <div className="border-2 border-dashed border-border rounded-lg p-4 sm:p-6 text-center cursor-pointer hover:border-primary/50 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.txt,.doc,.docx"
            onChange={handleFileSelect}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label="Välj fil"
          />
          <Upload className="h-8 w-8 text-muted-foreground mb-2 mx-auto" />
          <p className="text-sm text-muted-foreground text-center mb-4">
            {placeholder}
          </p>
          {validationError && (
            <div className="flex items-center justify-center gap-1 text-xs text-destructive mb-4">
              <AlertTriangle className="h-3 w-3" />
              {validationError}
            </div>
          )}
          
          <div className="flex flex-col sm:flex-row justify-center gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 sm:flex-none min-w-0"
            >
              <Upload className="h-4 w-4 mr-2 flex-shrink-0" />
              <span className="truncate">Välj fil</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={startCamera}
              className="flex-1 sm:flex-none min-w-0"
            >
              <Camera className="h-4 w-4 mr-2 flex-shrink-0" />
              <span className="truncate">Fotografera</span>
            </Button>
          </div>
        </div>

        {/* Success indicator */}
        {selectedFile && (
          <div className="flex items-center justify-center space-x-2 text-green-600 dark:text-green-400">
            <Check className="h-4 w-4" />
            <span className="text-sm">Fil vald: {selectedFile.name}</span>
          </div>
        )}
      </div>

      {/* Camera Dialog */}
      <Dialog open={showCamera} onOpenChange={() => stopCamera()}>
        <DialogContent className="w-[95vw] max-w-[95vw] sm:max-w-4xl max-h-[95vh] overflow-hidden p-3 sm:p-6">
          <DialogHeader>
            <DialogTitle>Fotografera</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="relative bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full h-[250px] sm:h-[400px] object-cover"
              />
            </div>
            
            <div className="flex flex-col gap-2 w-full">
              <Button variant="outline" onClick={stopCamera} className="w-full min-w-0">
                <X className="h-4 w-4 mr-2 flex-shrink-0" />
                <span className="truncate">Avbryt</span>
              </Button>
              
              <Button onClick={capturePhoto} className="w-full min-w-0">
                <Camera className="h-4 w-4 mr-2 flex-shrink-0" />
                <span className="truncate">Ta foto</span>
              </Button>
            </div>
          </div>
          
          <canvas ref={canvasRef} className="hidden" />
        </DialogContent>
      </Dialog>
    </div>
  );
};