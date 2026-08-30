import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileText, X, Loader2, Image, FileType, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  onFileContent: (content: string, fileName: string) => void;
  onFileUpload?: (file: File) => void;
  onMultipleFilesUpload?: (files: File[]) => void;
  isLoading?: boolean;
  acceptedTypes?: string;
  supportOCR?: boolean;
  multiple?: boolean;
}

const getFileIcon = (type: string) => {
  if (type.startsWith('image/')) return <Image className="w-5 h-5 text-primary" />;
  if (type.includes('pdf')) return <FileType className="w-5 h-5 text-red-500" />;
  if (type.includes('word') || type.includes('document')) return <FileType className="w-5 h-5 text-blue-500" />;
  return <FileText className="w-5 h-5 text-primary" />;
};

const isTextFile = (file: File): boolean => {
  const textExtensions = ['.txt', '.csv', '.md', '.json', '.xml', '.html'];
  const textMimeTypes = ['text/', 'application/json', 'application/xml'];
  const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
  if (textExtensions.includes(ext)) return true;
  return textMimeTypes.some(t => file.type.startsWith(t));
};

const isOCRFile = (file: File): boolean => {
  const ocrExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.docx', '.doc'];
  const ocrMimeTypes = [
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword'
  ];
  const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
  if (ocrExtensions.includes(ext)) return true;
  return ocrMimeTypes.some(t => file.type === t);
};

export const FileUpload = ({ 
  onFileContent, 
  onFileUpload,
  onMultipleFilesUpload,
  isLoading = false,
  acceptedTypes = ".txt,.csv,.md,.json,.pdf,.png,.jpg,.jpeg,.webp,.docx,.doc",
  supportOCR = true,
  multiple = false,
}: FileUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [processingType, setProcessingType] = useState<'text' | 'ocr' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (multiple) {
      addFiles(files);
    } else if (files[0]) {
      processSingleFile(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (multiple) {
      addFiles(files);
    } else if (files[0]) {
      processSingleFile(files[0]);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const addFiles = (newFiles: File[]) => {
    setSelectedFiles(prev => {
      const existing = new Set(prev.map(f => f.name + f.size));
      const unique = newFiles.filter(f => !existing.has(f.name + f.size));
      return [...prev, ...unique];
    });
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmitMultiple = () => {
    if (selectedFiles.length === 0) return;

    // Always delegate to the multi-file handler so the parent can show preferences
    if (onMultipleFilesUpload) {
      onMultipleFilesUpload(selectedFiles);
      return;
    }

    // Fallback: read text files directly
    const textFiles = selectedFiles.filter(isTextFile);
    if (textFiles.length === selectedFiles.length) {
      setProcessingType('text');
      Promise.all(textFiles.map(f => f.text())).then(contents => {
        const combined = contents.join('\n\n---\n\n');
        const names = textFiles.map(f => f.name).join(', ');
        onFileContent(combined, names);
        setProcessingType(null);
      });
    }
  };

  const processSingleFile = async (file: File) => {
    setSelectedFiles([file]);
    if (isTextFile(file)) {
      setProcessingType('text');
      try {
        const content = await file.text();
        onFileContent(content, file.name);
      } catch (error) {
        console.error("Error reading text file:", error);
      }
      setProcessingType(null);
      return;
    }
    if (supportOCR && isOCRFile(file) && onFileUpload) {
      setProcessingType('ocr');
      onFileUpload(file);
      return;
    }
    try {
      const content = await file.text();
      onFileContent(content, file.name);
    } catch (error) {
      console.error("Error reading file:", error);
    }
  };

  const clearFiles = () => {
    setSelectedFiles([]);
    setProcessingType(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const getProcessingLabel = () => {
    if (processingType === 'ocr') return "Извлекаю текст (OCR)...";
    if (processingType === 'text') return "Читаю файлы...";
    return "Обрабатываю...";
  };

  const hasFiles = selectedFiles.length > 0;

  return (
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        accept={acceptedTypes}
        onChange={handleFileSelect}
        className="hidden"
        disabled={isLoading}
        multiple={multiple}
      />

      {hasFiles ? (
        <div className="space-y-3">
          <AnimatePresence>
            {selectedFiles.map((file, index) => (
              <motion.div
                key={file.name + file.size}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex items-center justify-between p-3 bg-primary/10 rounded-xl border border-primary/20"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-1.5 bg-primary/20 rounded-lg shrink-0">
                    {getFileIcon(file.type)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground text-sm truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                {!isLoading && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeFile(index)}
                    className="hover:bg-destructive/20 shrink-0 h-8 w-8"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {isLoading && (
            <div className="flex items-center gap-2 justify-center py-2">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">{getProcessingLabel()}</span>
            </div>
          )}

          {!isLoading && (
            <div className="flex gap-2">
              {multiple && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Ещё файл
                </Button>
              )}
              {multiple && selectedFiles.length > 0 && (
                <Button
                  size="sm"
                  onClick={handleSubmitMultiple}
                  className="gap-1.5 bg-primary text-primary-foreground"
                >
                  Сканировать {selectedFiles.length > 1 ? `(${selectedFiles.length})` : ''}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFiles}
                className="text-muted-foreground"
              >
                Очистить
              </Button>
            </div>
          )}
        </div>
      ) : (
        <motion.div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          className={cn(
            "flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-2xl cursor-pointer transition-all",
            isDragging
              ? "border-primary bg-primary/10"
              : "border-muted-foreground/30 hover:border-primary/50 hover:bg-primary/5"
          )}
        >
          <motion.div
            animate={isDragging ? { scale: 1.1, rotate: 5 } : { scale: 1, rotate: 0 }}
            className="p-4 bg-primary/10 rounded-full mb-4"
          >
            <Upload className="w-8 h-8 text-primary" />
          </motion.div>
          <p className="text-lg font-semibold text-foreground mb-1">
            {multiple ? "Перетащите файлы сюда" : "Перетащите файл сюда"}
          </p>
          <p className="text-sm text-muted-foreground text-center">
            Поддерживаются: PDF, Word, изображения, текстовые файлы
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-3">
            <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">PDF</span>
            <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">Word</span>
            <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">PNG/JPG</span>
            <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">TXT</span>
          </div>
        </motion.div>
      )}
    </div>
  );
};
