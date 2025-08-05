import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Camera, X, FileText, Download, RotateCcw } from "lucide-react";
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

  const detectDocumentCorners = (imageData: ImageData): { x: number, y: number }[] | null => {
    const { data, width, height } = imageData;
    
    // Convert to grayscale and apply edge detection
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < data.length; i += 4) {
      const val = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      gray[i / 4] = val;
    }
    
    // Simple edge detection using sobel filter
    const edges = new Uint8Array(width * height);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const gx = gray[idx - width - 1] * -1 + gray[idx - width + 1] * 1 +
                   gray[idx - 1] * -2 + gray[idx + 1] * 2 +
                   gray[idx + width - 1] * -1 + gray[idx + width + 1] * 1;
        const gy = gray[idx - width - 1] * -1 + gray[idx - width] * -2 + gray[idx - width + 1] * -1 +
                   gray[idx + width - 1] * 1 + gray[idx + width] * 2 + gray[idx + width + 1] * 1;
        edges[idx] = Math.min(255, Math.sqrt(gx * gx + gy * gy));
      }
    }
    
    // Find the largest rectangular contour (simple heuristic)
    // For demo purposes, we'll return approximate A4 corners
    const margin = Math.min(width, height) * 0.1;
    return [
      { x: margin, y: margin },                    // Top-left
      { x: width - margin, y: margin },            // Top-right
      { x: width - margin, y: height - margin },   // Bottom-right
      { x: margin, y: height - margin }            // Bottom-left
    ];
  };

  const perspectiveCorrection = (imageData: string, corners: { x: number, y: number }[]): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(imageData);

        // Set canvas to A4 proportions (210:297)
        const targetWidth = 1240; // Higher resolution for better quality
        const targetHeight = 1754;
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        // Simple perspective transformation approximation
        // This is a simplified version - in production you'd use a full perspective transform
        const [tl, tr, br, bl] = corners;
        
        // Calculate transformation matrix (simplified)
        const srcWidth = tr.x - tl.x;
        const srcHeight = bl.y - tl.y;
        
        ctx.save();
        ctx.setTransform(
          targetWidth / srcWidth, 0,
          0, targetHeight / srcHeight,
          -tl.x * targetWidth / srcWidth,
          -tl.y * targetHeight / srcHeight
        );
        
        ctx.drawImage(img, 0, 0);
        ctx.restore();
        
        resolve(canvas.toDataURL('image/jpeg', 0.95));
      };
      img.src = imageData;
    });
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
        ctx.drawImage(img, 0, 0);

        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = data.data;

        // Advanced document enhancement
        for (let i = 0; i < pixels.length; i += 4) {
          // Convert to grayscale
          const gray = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
          
          // Adaptive threshold for better text clarity
          const contrast = 2.0;
          const brightness = 30;
          let enhanced = (gray - 128) * contrast + 128 + brightness;
          enhanced = Math.min(255, Math.max(0, enhanced));
          
          // Sharp black and white for text documents
          const threshold = enhanced > 160 ? 255 : enhanced < 90 ? 0 : enhanced;
          
          pixels[i] = threshold;
          pixels[i + 1] = threshold;
          pixels[i + 2] = threshold;
        }

        ctx.putImageData(data, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.95));
      };
      img.src = imageData;
    });
  };

  const generatePDF = async () => {
    if (!capturedImage) return;

    setIsProcessing(true);

    try {
      // First, detect document corners for perspective correction
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      if (!tempCtx) return;

      const img = new Image();
      
      await new Promise<void>((resolve) => {
        img.onload = () => {
          tempCanvas.width = img.width;
          tempCanvas.height = img.height;
          tempCtx.drawImage(img, 0, 0);
          
          const imageData = tempCtx.getImageData(0, 0, img.width, img.height);
          const corners = detectDocumentCorners(imageData);
          
          if (corners) {
            // Apply perspective correction
            perspectiveCorrection(capturedImage, corners).then(correctedImage => {
              // Enhance the corrected image
              enhanceImage(correctedImage).then(enhancedImage => {
                // Create PDF with A4 dimensions
                const pdf = new jsPDF('portrait', 'mm', 'a4');
                const pdfWidth = 210; // A4 width
                const pdfHeight = 297; // A4 height
                
                // Add the enhanced image to fill the entire A4 page
                pdf.addImage(enhancedImage, 'JPEG', 0, 0, pdfWidth, pdfHeight);
                
                const pdfBlob = pdf.output('blob');
                const file = new File([pdfBlob], `scanned_document_${Date.now()}.pdf`, { type: 'application/pdf' });
                
                onPDFGenerated(file);
                onOpenChange(false);
                setIsProcessing(false);
              });
            });
          } else {
            // Fallback to simple enhancement if corner detection fails
            enhanceImage(capturedImage).then(enhancedImage => {
              const pdf = new jsPDF('portrait', 'mm', 'a4');
              pdf.addImage(enhancedImage, 'JPEG', 10, 10, 190, 277); // With margins
              
              const pdfBlob = pdf.output('blob');
              const file = new File([pdfBlob], `scanned_document_${Date.now()}.pdf`, { type: 'application/pdf' });
              
              onPDFGenerated(file);
              onOpenChange(false);
              setIsProcessing(false);
            });
          }
          resolve();
        };
        img.src = capturedImage;
      });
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
      <DialogContent className="w-[95vw] max-w-[95vw] sm:max-w-4xl h-[90vh] max-h-[90vh] overflow-hidden p-3 sm:p-6">
        <DialogHeader className="pb-2">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <FileText className="h-4 w-4 sm:h-5 sm:w-5" />
            Dokumentscanner
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-3 sm:space-y-4 overflow-hidden">
          {!capturedImage ? (
            <>
              <div className="relative bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-[250px] sm:h-[400px] object-cover"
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
                    className="w-full h-[300px] sm:h-[400px] object-contain bg-gray-100 rounded-lg"
                  />
                </div>
                
                <div className="text-center text-xs sm:text-sm text-muted-foreground px-2">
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