import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Camera, X, Check } from "lucide-react";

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
  const [showCamera, setShowCamera] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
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

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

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
        onFileSelect(file);
        stopCamera();
      }
    }, 'image/jpeg', 0.8);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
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
            accept={accept}
            onChange={handleFileSelect}
            className="hidden"
          />
          
          <div className="space-y-3">
            <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="text-xs sm:text-sm text-muted-foreground px-2">
              {selectedFile ? selectedFile.name : placeholder}
            </p>
            
            <div className="flex flex-col sm:flex-row justify-center space-y-2 sm:space-y-0 sm:space-x-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                Välj fil
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startCamera}
              >
                <Camera className="h-4 w-4 mr-2" />
                Fotografera
              </Button>
            </div>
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
            
            <div className="flex flex-col space-y-2">
              <Button variant="outline" onClick={stopCamera} className="w-full">
                <X className="h-4 w-4 mr-2" />
                Avbryt
              </Button>
              
              <Button onClick={capturePhoto} className="w-full">
                <Camera className="h-4 w-4 mr-2" />
                Ta foto
              </Button>
            </div>
          </div>
          
          <canvas ref={canvasRef} className="hidden" />
        </DialogContent>
      </Dialog>
    </div>
  );
};