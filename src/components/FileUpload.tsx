import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Check, AlertTriangle } from "lucide-react";
import { fileUploadSchema } from "@/lib/validation";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  selectedFile: File | null;
  accept?: string;
  label: string;
  placeholder?: string;
  className?: string;
}

export const FileUpload = ({ 
  onFileSelect, 
  selectedFile, 
  accept = "image/*,.pdf", 
  label,
  placeholder = "Klicka för att ladda upp fil",
  className = ""
}: FileUploadProps) => {
  const { toast } = useToast();
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      {label && <label className="block text-sm font-medium mb-2">{label}</label>}
      
      <div className="space-y-3">
        {/* File upload area */}
        <div className="border-2 border-dashed border-border rounded-lg p-4 sm:p-6 text-center hover:border-primary/50 transition-colors relative">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.txt,.doc,.docx"
            onChange={handleFileSelect}
            className="sr-only"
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
          
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="min-w-0"
          >
            <Upload className="h-4 w-4 mr-2 flex-shrink-0" />
            <span className="truncate">Välj fil</span>
          </Button>
        </div>

        {/* Success indicator */}
        {selectedFile && (
          <div className="flex items-center justify-center space-x-2 text-green-600 dark:text-green-400">
            <Check className="h-4 w-4" />
            <span className="text-sm">Fil vald: {selectedFile.name}</span>
          </div>
        )}
      </div>
    </div>
  );
};