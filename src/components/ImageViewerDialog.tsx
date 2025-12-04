import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Download, X, ExternalLink } from "lucide-react";

interface ImageViewerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  title: string;
  fileName?: string;
  originalPath?: string;
}

const isPdfFile = (url: string | null, fileName?: string, originalPath?: string): boolean => {
  // Check original path first (most reliable)
  if (originalPath) {
    const lowerPath = originalPath.toLowerCase();
    if (lowerPath.endsWith('.pdf')) return true;
  }
  
  // Check fileName
  if (fileName) {
    const lowerFileName = fileName.toLowerCase();
    if (lowerFileName.endsWith('.pdf') || lowerFileName.includes('.pdf')) return true;
  }
  
  // Check URL as fallback
  if (url) {
    const lowerUrl = url.toLowerCase();
    if (lowerUrl.includes('.pdf') || lowerUrl.includes('application/pdf')) return true;
  }
  
  return false;
};

export const ImageViewerDialog = ({ 
  isOpen, 
  onClose, 
  imageUrl, 
  title, 
  fileName,
  originalPath
}: ImageViewerDialogProps) => {
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const isPdf = isPdfFile(imageUrl, fileName, originalPath);

  useEffect(() => {
    if (isOpen) {
      setImageLoading(true);
      setImageError(false);
    }
  }, [isOpen, imageUrl]);

  const handleDownload = async () => {
    if (!imageUrl) return;
    
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      const extension = isPdf ? '.pdf' : '';
      a.download = fileName ? (fileName.includes('.') ? fileName : `${fileName}${extension}`) : (isPdf ? 'document.pdf' : 'image');
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error downloading file:', error);
    }
  };

  const handleImageLoad = () => {
    setImageLoading(false);
    setImageError(false);
  };

  const handleImageError = () => {
    setImageLoading(false);
    setImageError(true);
  };

  const handlePdfLoad = () => {
    setImageLoading(false);
  };

  const handleOpenInNewTab = () => {
    if (imageUrl) {
      window.open(imageUrl, '_blank');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden p-0 [&>button]:hidden">
        <DialogHeader className="p-6 pb-3">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
            <div className="flex items-center gap-2">
              {imageUrl && !imageError && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenInNewTab}
                    className="flex items-center gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Öppna
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownload}
                    className="flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Ladda ner
                  </Button>
                </>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <DialogDescription className="sr-only">
            {isPdf ? 'PDF-dokumentvisare' : 'Bildvisare'}
          </DialogDescription>
        </DialogHeader>
        
        <div className="relative flex items-center justify-center min-h-[400px] bg-muted/20 m-6 mt-0 rounded-lg overflow-hidden">
          {imageLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}
          
          {isPdf ? (
            <>
              {imageUrl && (
                <iframe
                  src={`${imageUrl}#toolbar=1&navpanes=0`}
                  className="w-full h-[60vh] border-0"
                  title={title}
                  onLoad={handlePdfLoad}
                />
              )}
            </>
          ) : (
            <>
              {imageError && (
                <div className="absolute inset-0 flex items-center justify-center text-center">
                  <div>
                    <p className="text-muted-foreground mb-2">Kunde inte ladda bilden</p>
                    <Button variant="outline" size="sm" onClick={handleOpenInNewTab}>
                      Öppna i ny flik
                    </Button>
                  </div>
                </div>
              )}
              
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt={title}
                  className="max-w-full max-h-[60vh] object-contain"
                  onLoad={handleImageLoad}
                  onError={handleImageError}
                  style={{ display: imageError ? 'none' : 'block' }}
                />
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
