import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { 
  Upload, FileSpreadsheet, Loader2, Check, X, 
  Download, AlertCircle, CheckCircle2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ParsedWord {
  word: string;
  translation: string;
  transcription?: string;
  example_sentence?: string;
  difficulty?: string;
  selected: boolean;
  valid: boolean;
}

interface Lesson {
  id: string;
  title: string;
}

interface WordsImportProps {
  courseId: string;  // This is now module_id
  lessons?: Lesson[];
  onImportComplete: () => void;
}

const EXPECTED_COLUMNS = ["word", "translation", "transcription", "example_sentence", "difficulty"];

// Safe CSV parser that handles quoted fields and escapes
function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) return [];

  // Parse header row
  const headers = parseCSVLine(lines[0]);
  
  // Parse data rows
  const data: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length === 0) continue;
    
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header.trim()] = values[index]?.trim() || "";
    });
    data.push(row);
  }
  
  return data;
}

// Parse a single CSV line, handling quoted fields
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote
          current += '"';
          i++;
        } else {
          // End of quoted field
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',' || char === ';' || char === '\t') {
        result.push(current);
        current = "";
      } else {
        current += char;
      }
    }
  }
  result.push(current);
  
  return result;
}

// Generate CSV content for download
function generateCSV(data: string[][]): string {
  return data.map(row => 
    row.map(cell => {
      // Escape quotes and wrap in quotes if contains special chars
      if (cell.includes(',') || cell.includes('"') || cell.includes('\n') || cell.includes(';')) {
        return `"${cell.replace(/"/g, '""')}"`;
      }
      return cell;
    }).join(',')
  ).join('\n');
}

export function WordsImport({ courseId, lessons, onImportComplete }: WordsImportProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedWords, setParsedWords] = useState<ParsedWord[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [fileName, setFileName] = useState("");

  const downloadTemplate = () => {
    const template = [
      ["word", "translation", "transcription", "example_sentence", "difficulty"],
      ["hello", "привет", "[həˈləʊ]", "Hello, how are you?", "A1"],
      ["goodbye", "до свидания", "[ɡʊdˈbaɪ]", "Goodbye, see you later!", "A1"],
    ];

    const csvContent = generateCSV(template);
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'words_template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const processFile = async (file: File) => {
    setIsProcessing(true);
    setFileName(file.name);

    try {
      const text = await file.text();
      const jsonData = parseCSV(text);

      if (jsonData.length === 0) {
        throw new Error("Файл пустой или неверный формат");
      }

      const words: ParsedWord[] = jsonData.map((row) => {
        const word = String(row.word || row["Слово"] || row["Word"] || "").trim();
        const translation = String(row.translation || row["Перевод"] || row["Translation"] || "").trim();
        const transcription = String(row.transcription || row["Транскрипция"] || row["Transcription"] || "").trim();
        const example = String(row.example_sentence || row["Пример"] || row["Example"] || "").trim();
        const difficulty = String(row.difficulty || row["Уровень"] || row["Difficulty"] || "A1").trim().toUpperCase();

        const valid = word.length > 0 && translation.length > 0;

        return {
          word,
          translation,
          transcription: transcription || undefined,
          example_sentence: example || undefined,
          difficulty: ["A1", "A2", "B1", "B2", "C1", "C2"].includes(difficulty) ? difficulty : "A1",
          selected: valid,
          valid,
        };
      });

      setParsedWords(words);

      const validCount = words.filter(w => w.valid).length;
      toast({
        title: `Найдено ${validCount} слов`,
        description: words.length !== validCount 
          ? `${words.length - validCount} строк пропущено (нет слова или перевода)` 
          : undefined,
      });
    } catch (error) {
      console.error("Error processing file:", error);
      toast({
        title: "Ошибка обработки файла",
        description: error instanceof Error ? error.message : "Проверьте формат файла",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const toggleWordSelection = (index: number) => {
    setParsedWords(prev => 
      prev.map((w, i) => i === index ? { ...w, selected: !w.selected } : w)
    );
  };

  const toggleAll = (selected: boolean) => {
    setParsedWords(prev => 
      prev.map(w => w.valid ? { ...w, selected } : w)
    );
  };

  const importWords = async () => {
    const selectedWords = parsedWords.filter(w => w.selected && w.valid);
    
    if (selectedWords.length === 0) {
      toast({
        title: "Нет выбранных слов",
        description: "Выберите слова для импорта",
        variant: "destructive",
      });
      return;
    }

    setIsImporting(true);

    try {
      const wordsToInsert = selectedWords.map(w => ({
        course_id: courseId,
        word: w.word,
        translation: w.translation,
        transcription: w.transcription || null,
        example_sentence: w.example_sentence || null,
        difficulty: w.difficulty as "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
        lesson_id: selectedLessonId || null,
      }));

      const { error } = await supabase
        .from("words")
        .insert(wordsToInsert);

      if (error) throw error;

      toast({
        title: `Импортировано ${selectedWords.length} слов! 🎉`,
      });

      setIsOpen(false);
      setParsedWords([]);
      setFileName("");
      setSelectedLessonId("");
      onImportComplete();
    } catch (error) {
      console.error("Error importing words:", error);
      toast({
        title: "Ошибка импорта",
        description: "Не удалось импортировать слова",
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
    }
  };

  const resetImport = () => {
    setParsedWords([]);
    setFileName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const selectedCount = parsedWords.filter(w => w.selected).length;
  const validCount = parsedWords.filter(w => w.valid).length;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setIsOpen(true)}
        className="gap-2"
      >
        <FileSpreadsheet className="w-4 h-4" />
        Импорт
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" />
              Импорт слов из файла
            </DialogTitle>
          </DialogHeader>

          {parsedWords.length === 0 ? (
            <div className="space-y-4">
              {/* Drop zone */}
              <div
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                  isDragging 
                    ? "border-primary bg-primary/5" 
                    : "border-muted-foreground/30 hover:border-primary/50"
                }`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                {isProcessing ? (
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-10 h-10 animate-spin text-primary" />
                    <p className="text-muted-foreground">Обрабатываю файл...</p>
                  </div>
                ) : (
                  <>
                    <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
                    <p className="font-medium mb-2">
                      Перетащите файл сюда или{" "}
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="text-primary underline"
                      >
                        выберите
                      </button>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Поддерживается формат: .csv
                    </p>
                  </>
                )}
              </div>

              {/* Template download */}
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                <div>
                  <p className="font-medium">Нужен шаблон?</p>
                  <p className="text-sm text-muted-foreground">
                    Скачайте пример файла с правильной структурой
                  </p>
                </div>
                <Button variant="outline" onClick={downloadTemplate} className="gap-2">
                  <Download className="w-4 h-4" />
                  Скачать шаблон
                </Button>
              </div>

              {/* Expected format */}
              <div className="p-4 bg-muted/30 rounded-xl">
                <p className="font-medium mb-2 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-muted-foreground" />
                  Ожидаемые колонки:
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXPECTED_COLUMNS.map((col, i) => (
                    <Badge key={col} variant={i < 2 ? "default" : "secondary"}>
                      {col} {i < 2 && "*"}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  * Обязательные поля
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-hidden flex flex-col space-y-4">
              {/* File info and actions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="gap-1">
                    <FileSpreadsheet className="w-3 h-3" />
                    {fileName}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {selectedCount} из {validCount} выбрано
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={resetImport}>
                  Загрузить другой файл
                </Button>
              </div>

              {/* Lesson selector */}
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">Добавить в урок:</span>
                <Select value={selectedLessonId} onValueChange={setSelectedLessonId}>
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="Без урока" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Без урока</SelectItem>
                    {lessons.map(lesson => (
                      <SelectItem key={lesson.id} value={lesson.id}>
                        {lesson.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Words table */}
              <div className="flex-1 overflow-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedCount === validCount && validCount > 0}
                          onCheckedChange={(checked) => toggleAll(!!checked)}
                        />
                      </TableHead>
                      <TableHead>Слово</TableHead>
                      <TableHead>Перевод</TableHead>
                      <TableHead>Транскрипция</TableHead>
                      <TableHead>Пример</TableHead>
                      <TableHead className="w-20">Уровень</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedWords.map((word, index) => (
                      <TableRow 
                        key={index}
                        className={!word.valid ? "opacity-50 bg-destructive/5" : ""}
                      >
                        <TableCell>
                          <Checkbox
                            checked={word.selected}
                            disabled={!word.valid}
                            onCheckedChange={() => toggleWordSelection(index)}
                          />
                        </TableCell>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {word.word || <span className="text-destructive">—</span>}
                            {!word.valid && (
                              <AlertCircle className="w-4 h-4 text-destructive" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {word.translation || <span className="text-destructive">—</span>}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {word.transcription || "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground max-w-48 truncate">
                          {word.example_sentence || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{word.difficulty}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setIsOpen(false)} className="flex-1">
                  Отмена
                </Button>
                <Button 
                  onClick={importWords} 
                  disabled={isImporting || selectedCount === 0}
                  className="flex-1 bg-primary text-white font-bold gap-2"
                >
                  {isImporting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      Импортировать {selectedCount} слов
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
