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
  const [showDocumentScanner, setShowDocumentScanner] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

      {/* Document Scanner */}
      <DocumentScanner 
        open={showDocumentScanner}
        onOpenChange={setShowDocumentScanner}
        onPDFGenerated={onFileSelect}
      />
    </div>
  );
};