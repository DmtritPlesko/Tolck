import { motion } from "framer-motion";
import { Globe, BookOpen, Target, Sparkles, Plus, Check, Volume2, Wand2, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useTTS } from "@/hooks/useTTS";
import { TTSUnavailableDialog } from "@/components/courses/TTSUnavailableDialog";
import { resolveLanguageLabel } from "@/lib/languageNames";
import { getPlatformLanguage } from "@/lib/platformLanguage";

interface Word {
  word: string;
  translation: string;
  transcription?: string;
  part_of_speech: string;
  difficulty: string;
  example_sentence?: string;
  example_translation?: string;
}

interface AnalysisData {
  detected_language: string;
  language_name: string;
  topic: string;
  difficulty_level: string;
  words: Word[];
}

interface AnalysisResultProps {
  data: AnalysisData;
  selectedWords: string[];
  onToggleWord: (word: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onAddToCourse: () => void;
  onCreateMiniCourse?: () => void;
}

const difficultyColors: Record<string, string> = {
  A1: "bg-green-500",
  A2: "bg-lime-500",
  B1: "bg-yellow-500",
  B2: "bg-orange-500",
  C1: "bg-red-500",
  C2: "bg-purple-500",
};

const partOfSpeechLabels: Record<string, string> = {
  noun: "Сущ.",
  verb: "Глагол",
  adjective: "Прил.",
  adverb: "Нареч.",
  pronoun: "Мест.",
  preposition: "Предлог",
  conjunction: "Союз",
  interjection: "Межд.",
  article: "Артикль",
  determiner: "Опред.",
};

export const AnalysisResult = ({
  data,
  selectedWords,
  onToggleWord,
  onSelectAll,
  onDeselectAll,
  onAddToCourse,
  onCreateMiniCourse,
}: AnalysisResultProps) => {
  const { speak, isLoading: isSpeaking, showUnavailable, setShowUnavailable } = useTTS();

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };


  return (
    <>
    <motion.div
      initial="hidden"
      animate="show"
      variants={containerVariants}
      className="space-y-6 w-full max-w-full overflow-x-hidden"
    >
      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <motion.div variants={itemVariants} className="card-kid p-3 sm:p-4 text-center min-w-0">
          <Globe className="w-7 h-7 sm:w-8 sm:h-8 mx-auto mb-2 text-primary" />
          <p className="text-xs sm:text-sm text-muted-foreground">Язык</p>
          <p className="font-bold text-base sm:text-lg truncate">{resolveLanguageLabel(data.detected_language, data.language_name, getPlatformLanguage())}</p>
        </motion.div>

        <motion.div variants={itemVariants} className="card-kid p-3 sm:p-4 text-center min-w-0">
          <BookOpen className="w-7 h-7 sm:w-8 sm:h-8 mx-auto mb-2 text-secondary" />
          <p className="text-xs sm:text-sm text-muted-foreground">Тема</p>
          <p className="font-bold text-base sm:text-lg truncate">{data.topic}</p>
        </motion.div>

        <motion.div variants={itemVariants} className="card-kid p-3 sm:p-4 text-center min-w-0">
          <Target className="w-7 h-7 sm:w-8 sm:h-8 mx-auto mb-2 text-accent" />
          <p className="text-xs sm:text-sm text-muted-foreground">Уровень</p>
          <p className="font-bold text-base sm:text-lg">{data.difficulty_level}</p>
        </motion.div>

        <motion.div variants={itemVariants} className="card-kid p-3 sm:p-4 text-center min-w-0">
          <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 mx-auto mb-2 text-kid-purple" />
          <p className="text-xs sm:text-sm text-muted-foreground">Слова</p>
          <p className="font-bold text-base sm:text-lg">{data.words.length}</p>
        </motion.div>
      </div>

      {/* Words List */}
      <motion.div variants={itemVariants} className="card-kid p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <h3 className="text-lg sm:text-xl font-bold">Извлечённые слова</h3>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={onSelectAll}>
              Выбрать все
            </Button>
            <Button variant="outline" size="sm" onClick={onDeselectAll}>
              Снять все
            </Button>
            <Badge variant="secondary" className="text-sm">
              Выбрано: {selectedWords.length}
            </Badge>
          </div>
        </div>


        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
          {data.words.map((word, index) => {
            const isSelected = selectedWords.includes(word.word);
            
            return (
              <motion.div
                key={`${word.word}-${index}`}
                variants={itemVariants}
                whileHover={{ scale: 1.01 }}
                onClick={() => onToggleWord(word.word)}
                className={cn(
                  "p-3 rounded-xl border-2 cursor-pointer transition-all",
                  isSelected
                    ? "border-primary bg-primary/10"
                    : "border-transparent bg-muted/50 hover:bg-muted"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          speak(word.word, data.detected_language);
                        }}
                        className="p-1.5 rounded-full bg-primary/20 hover:bg-primary/30 text-primary transition-colors"
                        title="Озвучить слово"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <span className="font-bold text-lg break-words">{word.word}</span>
                      {word.transcription && (
                        <span className="text-sm text-muted-foreground">
                          [{word.transcription}]
                        </span>
                      )}
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs text-white border-0",
                          difficultyColors[word.difficulty] || "bg-gray-500"
                        )}
                      >
                        {word.difficulty}
                      </Badge>
                      {word.part_of_speech && (
                        <Badge variant="secondary" className="text-xs">
                          {partOfSpeechLabels[word.part_of_speech.toLowerCase()] || word.part_of_speech}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {word.translation}
                    </p>
                    {word.example_sentence && (
                      <p className="text-xs text-muted-foreground mt-2 italic">
                        "{word.example_sentence}"
                      </p>
                    )}
                  </div>
                  
                  <div className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-all",
                    isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
                  )}>
                    {isSelected ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      {/* Action footer */}
      {selectedWords.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="sticky bottom-4 space-y-2"
        >
          {onCreateMiniCourse && (
            <div className="rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 via-fuchsia-500/10 to-sky-500/10 p-3 sm:p-4 backdrop-blur-sm">
              <p className="text-sm font-semibold mb-3 text-center">
                Что дальше? Выбрано {selectedWords.length} слов ✨
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  onClick={onCreateMiniCourse}
                  size="lg"
                  className="gap-2 text-white bg-gradient-to-r from-violet-600 via-fuchsia-500 to-primary hover:opacity-95 shadow-lg"
                >
                  <Wand2 className="w-5 h-5" />
                  Создай мини-курс
                </Button>
                <Button
                  onClick={onAddToCourse}
                  variant="outline"
                  size="lg"
                  className="gap-2 border-2"
                >
                  <PenLine className="w-5 h-5" />
                  Сделаю сам
                </Button>
              </div>
            </div>
          )}
          {!onCreateMiniCourse && (
            <Button
              onClick={onAddToCourse}
              className="btn-primary w-full gap-2"
              size="lg"
            >
              <Plus className="w-5 h-5" />
              Добавить {selectedWords.length} слов в курс
            </Button>
          )}
        </motion.div>
      )}
    </motion.div>
    <TTSUnavailableDialog open={showUnavailable} onOpenChange={setShowUnavailable} />
    </>
  );
};
