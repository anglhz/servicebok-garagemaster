import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Camera, X, Check, FileText } from "lucide-react";
import { DocumentScanner } from "./DocumentScanner";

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
  const [showDocumentScanner, setShowDocumentScanner] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment', // Försök använda bakre kamera först
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        } 
      });
      setStream(mediaStream);
      setShowCamera(true);
      
      // Vänta lite för att videon ska ladda
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      }, 100);
    } catch (error) {
      console.error('Error accessing camera:', error);
      // Fallback till filuppladdning om kamera inte finns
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

    // Sätt canvas storlek till video storlek
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Rita video frame på canvas
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Konvertera till blob
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `receipt_${Date.now()}.jpg`, { type: 'image/jpeg' });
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
        <div className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            onChange={handleFileSelect}
            className="hidden"
          />
          
          <div className="space-y-3">
            <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {selectedFile ? selectedFile.name : placeholder}
            </p>
            
            <div className="flex justify-center space-x-2 flex-wrap gap-2">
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

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDocumentScanner(true)}
              >
                <FileText className="h-4 w-4 mr-2" />
                Scanna dokument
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
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Fotografera dokument</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="relative bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full h-[400px] object-cover"
              />
              
              {/* Camera overlay guide */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="border-2 border-white/50 rounded-lg w-3/4 h-3/4 flex items-center justify-center">
                  <p className="text-white text-sm bg-black/50 px-3 py-1 rounded">
                    Placera dokumentet inom ramen
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex justify-center space-x-4">
              <Button variant="outline" onClick={stopCamera}>
                <X className="h-4 w-4 mr-2" />
                Avbryt
              </Button>
              
              <Button variant="gradient" onClick={capturePhoto}>
                <Camera className="h-4 w-4 mr-2" />
                Ta foto
              </Button>
            </div>
          </div>
          
          {/* Hidden canvas for photo capture */}
          <canvas ref={canvasRef} className="hidden" />
        </DialogContent>
      </Dialog>

      {/* Document Scanner */}
      <DocumentScanner 
        open={showDocumentScanner}
        onOpenChange={setShowDocumentScanner}
        onPDFGenerated={onFileSelect}
      />
    </div>
  );
};