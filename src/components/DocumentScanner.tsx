import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Camera, X, FileText, Download } from "lucide-react";
import jsPDF from 'jspdf';

interface DocumentScannerProps {
  onPDFGenerated: (file: File) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const DocumentScanner = ({ onPDFGenerated, open, onOpenChange }: DocumentScannerProps) => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
      
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      }, 100);
    } catch (error) {
      console.error('Error accessing camera:', error);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setCapturedImage(null);
    setIsProcessing(false);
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

    const imageData = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(imageData);
    stopCamera();
  };

  const enhanceImage = (imageData: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(imageData);

        canvas.width = img.width;
        canvas.height = img.height;

        // Draw original image
        ctx.drawImage(img, 0, 0);

        // Get image data for processing
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = data.data;

        // Enhance contrast and brightness
        for (let i = 0; i < pixels.length; i += 4) {
          // Convert to grayscale for document scanning
          const gray = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
          
          // Increase contrast
          const contrast = 1.5;
          const enhanced = Math.min(255, Math.max(0, (gray - 128) * contrast + 128));
          
          // Apply threshold for cleaner text
          const threshold = enhanced > 180 ? 255 : enhanced < 80 ? 0 : enhanced;
          
          pixels[i] = threshold;     // Red
          pixels[i + 1] = threshold; // Green
          pixels[i + 2] = threshold; // Blue
        }

        ctx.putImageData(data, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = imageData;
    });
  };

  const generatePDF = async () => {
    if (!capturedImage) return;

    setIsProcessing(true);

    try {
      // Enhance the image first
      const enhancedImage = await enhanceImage(capturedImage);

      // Create PDF
      const pdf = new jsPDF();
      const img = new Image();
      
      img.onload = () => {
        const imgWidth = 210; // A4 width in mm
        const imgHeight = (img.height * imgWidth) / img.width;
        
        pdf.addImage(enhancedImage, 'JPEG', 0, 0, imgWidth, imgHeight);
        
        // Convert PDF to blob
        const pdfBlob = pdf.output('blob');
        const file = new File([pdfBlob], `scanned_document_${Date.now()}.pdf`, { type: 'application/pdf' });
        
        onPDFGenerated(file);
        onOpenChange(false);
        setIsProcessing(false);
      };
      
      img.src = enhancedImage;
    } catch (error) {
      console.error('Error generating PDF:', error);
      setIsProcessing(false);
    }
  };

  const retakePhoto = () => {
    setCapturedImage(null);
    startCamera();
  };

  return (
    <Dialog open={open} onOpenChange={(open) => {
      if (!open) {
        stopCamera();
      }
      onOpenChange(open);
    }}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Dokumentscanner
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {!capturedImage ? (
            <>
              <div className="relative bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-[400px] object-cover"
                />
                
                {/* Document frame overlay */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="border-2 border-white/70 rounded-lg w-4/5 h-4/5 flex items-center justify-center">
                    <div className="absolute top-2 left-2 w-6 h-6 border-l-2 border-t-2 border-white/70"></div>
                    <div className="absolute top-2 right-2 w-6 h-6 border-r-2 border-t-2 border-white/70"></div>
                    <div className="absolute bottom-2 left-2 w-6 h-6 border-l-2 border-b-2 border-white/70"></div>
                    <div className="absolute bottom-2 right-2 w-6 h-6 border-r-2 border-b-2 border-white/70"></div>
                    <p className="text-white text-sm bg-black/50 px-3 py-1 rounded">
                      Placera dokumentet inom ramen
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-center space-x-4">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  <X className="h-4 w-4 mr-2" />
                  Avbryt
                </Button>
                
                <Button onClick={stream ? capturePhoto : startCamera}>
                  <Camera className="h-4 w-4 mr-2" />
                  {stream ? 'Ta foto' : 'Starta kamera'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4">
                <div className="relative">
                  <img 
                    src={capturedImage} 
                    alt="Captured document" 
                    className="w-full h-[400px] object-contain bg-gray-100 rounded-lg"
                  />
                </div>
                
                <div className="text-center text-sm text-muted-foreground">
                  Förhandsvisning av dokumentet. Klicka "Generera PDF" för att skapa en skannad PDF-fil.
                </div>
                
                <div className="flex justify-center space-x-4">
                  <Button variant="outline" onClick={retakePhoto}>
                    <Camera className="h-4 w-4 mr-2" />
                    Ta om
                  </Button>
                  
                  <Button 
                    onClick={generatePDF} 
                    disabled={isProcessing}
                    className="min-w-[120px]"
                  >
                    {isProcessing ? (
                      "Bearbetar..."
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" />
                        Generera PDF
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
        
        <canvas ref={canvasRef} className="hidden" />
      </DialogContent>
    </Dialog>
  );
};