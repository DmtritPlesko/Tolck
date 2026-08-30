import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Globe, AlertTriangle, CheckCircle2, Loader2, 
  ChevronRight, HelpCircle, RefreshCw, Languages, Search, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { 
  languageProfileService, 
  DetectionResult, 
  VerificationTest, 
  VerificationResult,
  FullAnalysisResult,
  LanguageProfile 
} from "@/services/languageProfileService";

interface LanguageDetectionTestProps {
  text?: string; // Теперь опциональный
  lockedLanguage?: { code: string; name: string };
  onComplete: (profile: LanguageProfile, analysisResult: FullAnalysisResult) => void;
  onCancel: () => void;
}

type Step = "input" | "detecting" | "verification" | "analyzing" | "complete" | "error";

export function LanguageDetectionTest({ text: initialText, lockedLanguage, onComplete, onCancel }: LanguageDetectionTestProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>(initialText ? "detecting" : "input");
  const [languageInput, setLanguageInput] = useState(lockedLanguage?.name || "");
  const [sampleText, setSampleText] = useState(initialText || "");
  const [detectionResult, setDetectionResult] = useState<DetectionResult | null>(null);
  const [verificationTest, setVerificationTest] = useState<VerificationTest | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [analysisResult, setAnalysisResult] = useState<FullAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Start detection when text is provided initially
  useEffect(() => {
    if (initialText && step === "detecting") {
      detectLanguage(initialText);
    }
  }, []);

  // Step 1: Detect language from sample text
  const detectLanguage = useCallback(async (textToAnalyze: string) => {
    setIsLoading(true);
    setError(null);
    setStep("detecting");
    
    try {
      const result = await languageProfileService.detectLanguage(textToAnalyze);
      setDetectionResult(result);
      
      if (result.needsVerification || result.confidence < 0.85) {
        // Generate verification test
        const languageStr = result.detectedLanguage.variant 
          ? `${result.detectedLanguage.name} (${result.detectedLanguage.variant})`
          : result.detectedLanguage.name;
        
        const test = await languageProfileService.generateVerificationTest(languageStr, textToAnalyze);
        setVerificationTest(test);
        setStep("verification");
      } else {
        // High confidence, proceed to analysis
        await performAnalysis(result.detectedLanguage.name, textToAnalyze);
      }
    } catch (err) {
      console.error("Detection error:", err);
      setError(err instanceof Error ? err.message : "Ошибка определения языка");
      setStep("error");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Start analysis directly with user-provided language name
  const startWithLanguageName = async () => {
    if (!languageInput.trim()) {
      toast({
        title: "Введите язык",
        description: "Укажите название языка для создания профиля",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      // Generate verification test for the provided language
      const test = await languageProfileService.generateVerificationTest(languageInput.trim(), sampleText.trim() || undefined);
      setVerificationTest(test);
      
      // Create a synthetic detection result
      setDetectionResult({
        detectedLanguage: {
          code: languageInput.trim().toLowerCase().substring(0, 3),
          name: languageInput.trim(),
          confidence: 0.5, // User-provided, needs verification
        },
        confidence: 0.5, // User-provided, needs verification
        needsVerification: true,
        verificationReason: "Язык указан пользователем, требуется подтверждение",
        identificationFeatures: [],
      });
      
      setStep("verification");
    } catch (err) {
      console.error("Verification generation error:", err);
      // If verification fails, go directly to analysis
      await performAnalysis(languageInput.trim(), sampleText || undefined);
    } finally {
      setIsLoading(false);
    }
  };

  // Answer a test question
  const handleAnswer = (questionId: string, answerId: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answerId }));
  };

  // Submit verification test
  const submitVerification = async () => {
    if (!detectionResult || !verificationTest) return;
    
    setIsLoading(true);
    try {
      const languageStr = detectionResult.detectedLanguage.variant 
        ? `${detectionResult.detectedLanguage.name} (${detectionResult.detectedLanguage.variant})`
        : detectionResult.detectedLanguage.name;
      
      // For metadata questions, we process answers (not verify correctness)
      const result = await languageProfileService.processTestAnswers(languageStr, answers, sampleText || undefined);
      setVerificationResult(result);
      
      if (result.isConfirmed) {
        await performAnalysis(languageStr, sampleText || undefined);
      } else {
        toast({
          title: "Язык не подтверждён",
          description: result.analysis,
          variant: "destructive",
        });
        // Allow retry with corrected language
        setStep("verification");
      }
    } catch (err) {
      console.error("Verification error:", err);
      setError(err instanceof Error ? err.message : "Ошибка верификации");
      setStep("error");
    } finally {
      setIsLoading(false);
    }
  };

  // Perform full language analysis
  const performAnalysis = async (confirmedLanguage: string, textToAnalyze?: string) => {
    setStep("analyzing");
    setIsLoading(true);
    
    try {
      const analysis = await languageProfileService.analyzeLanguage(confirmedLanguage, textToAnalyze);
      setAnalysisResult(analysis);
      setStep("complete");
    } catch (err) {
      console.error("Analysis error:", err);
      setError(err instanceof Error ? err.message : "Ошибка анализа языка");
      setStep("error");
    } finally {
      setIsLoading(false);
    }
  };

  // Save profile and complete
  const handleComplete = async () => {
    if (!analysisResult) return;
    
    setIsLoading(true);
    try {
      // Get current user
      const { data: { user } } = await import("@/integrations/supabase/client").then(m => m.supabase.auth.getUser());
      if (!user) throw new Error("Пользователь не авторизован");
      
      // If user came from "no dialect" flow, force the language code/name to attach
      // the new profile as a variant of the existing language.
      const toSave = lockedLanguage
        ? {
            ...analysisResult,
            languageIdentification: {
              ...analysisResult.languageIdentification,
              code: lockedLanguage.code,
              name: lockedLanguage.name,
              variant:
                analysisResult.languageIdentification.variant ||
                languageInput.trim() ||
                "Пользовательский диалект",
            },
          }
        : analysisResult;

      const profile = await languageProfileService.saveProfile(
        toSave,
        user.id,
        verificationTest || undefined
      );
      
      onComplete(profile, analysisResult);
      
      toast({
        title: "Языковой профиль создан",
        description: `Профиль для ${profile.language_name} успешно сохранён`,
      });
    } catch (err) {
      console.error("Save error:", err);
      toast({
        title: "Ошибка сохранения",
        description: err instanceof Error ? err.message : "Не удалось сохранить профиль",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Skip verification and use detection result
  const skipVerification = async () => {
    if (!detectionResult) return;
    
    const languageStr = detectionResult.detectedLanguage.variant 
      ? `${detectionResult.detectedLanguage.name} (${detectionResult.detectedLanguage.variant})`
      : detectionResult.detectedLanguage.name;
    
    await performAnalysis(languageStr, sampleText || undefined);
  };

  const currentQuestion = verificationTest?.questions[currentQuestionIndex];
  const totalQuestions = verificationTest?.questions.length || 0;
  const answeredCount = Object.keys(answers).length;
  const allAnswered = verificationTest ? answeredCount === totalQuestions : false;

  const stepNumber =
    step === "input" ? 1 :
    step === "detecting" || step === "verification" ? 2 :
    step === "analyzing" ? 3 :
    step === "complete" ? 4 : 1;

  return (
    <div className="flex flex-col h-full sm:h-auto sm:max-h-[90vh] bg-background">
      {/* Gradient hero header */}
      <div className="relative shrink-0 px-5 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 bg-gradient-to-br from-primary via-primary to-primary/80 text-primary-foreground overflow-hidden">
        <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.4) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.2) 0%, transparent 50%)" }} />
        <div className="relative flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-sm shadow-lg shrink-0">
            <Languages className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/70 mb-0.5">
              ✨ Шаг {stepNumber} из 4
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold leading-tight truncate">
              Создание языкового профиля
            </h2>
            <p className="text-xs sm:text-sm text-white/80 mt-0.5 truncate">
              {step === "input" && "Укажите изучаемый язык"}
              {step === "detecting" && "Определение языка и диалекта..."}
              {step === "verification" && "Подтверждение языка"}
              {step === "analyzing" && "Глубокий анализ структуры..."}
              {step === "complete" && "Анализ завершён"}
              {step === "error" && "Произошла ошибка"}
            </p>
          </div>
        </div>
        {/* Step progress dots */}
        <div className="relative flex gap-1.5 mt-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full transition-all ${
                n <= stepNumber ? "bg-white" : "bg-white/25"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6 space-y-6 pb-[env(safe-area-inset-bottom)]">
        <AnimatePresence mode="wait">
          {/* INPUT - Initial language input step */}
          {step === "input" && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <Alert>
                <Sparkles className="h-4 w-4" />
                <AlertDescription>
                  {lockedLanguage
                    ? `Добавление нового диалекта языка «${lockedLanguage.name}». Укажите название диалекта и при возможности образец текста — AI проанализирует его особенности.`
                    : "Укажите язык, который хотите изучать. AI проанализирует его структуру, фонетику, грамматику и культурный контекст для создания качественных учебных материалов."}
                </AlertDescription>
              </Alert>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="language" className="text-base font-semibold">
                    {lockedLanguage ? "Название диалекта *" : "Какой язык вы хотите изучать? *"}
                  </Label>
                  <Input
                    id="language"
                    value={languageInput}
                    onChange={(e) => setLanguageInput(e.target.value)}
                    placeholder={lockedLanguage ? "Например: Южнобережный, Степной..." : "Например: Бурятский, Татарский, Финский, Якутский..."}
                    className="text-lg"
                  />
                  <p className="text-xs text-muted-foreground">
                    {lockedLanguage
                      ? `Будет сохранён как вариант языка «${lockedLanguage.name}»`
                      : "Укажите точное название языка или диалекта"}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sample" className="text-base font-semibold">
                    Образец текста на этом языке (опционально)
                  </Label>
                  <Textarea
                    id="sample"
                    value={sampleText}
                    onChange={(e) => setSampleText(e.target.value)}
                    placeholder="Вставьте небольшой образец текста на изучаемом языке для более точного анализа..."
                    className="min-h-[100px] resize-none"
                  />
                  <p className="text-xs text-muted-foreground">
                    Образец поможет AI точнее определить особенности языка
                  </p>
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="ghost" onClick={onCancel}>
                  Отмена
                </Button>
                <Button 
                  onClick={startWithLanguageName}
                  disabled={!languageInput.trim() || isLoading}
                  className="gap-2"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  Анализировать язык
                </Button>
              </div>
            </motion.div>
          )}

          {/* DETECTING */}
          {step === "detecting" && (
            <motion.div
              key="detecting"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center py-8 gap-4"
            >
              <Loader2 className="w-12 h-12 animate-spin text-primary" />
              <p className="text-muted-foreground">Анализирую язык...</p>
            </motion.div>
          )}

          {/* VERIFICATION TEST */}
          {step === "verification" && detectionResult && (
            <motion.div
              key="verification"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {/* Language Info Card */}
              {verificationTest?.languageInfo && (
                <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-full bg-primary/10">
                        <Globe className="w-6 h-6 text-primary" />
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-lg">{verificationTest.languageInfo.name}</h3>
                          {verificationTest.languageInfo.endangermentStatus && verificationTest.languageInfo.endangermentStatus !== "safe" && (
                            <Badge variant="destructive" className="text-xs">
                              {verificationTest.languageInfo.endangermentStatus === "vulnerable" && "🔶 Уязвимый"}
                              {verificationTest.languageInfo.endangermentStatus === "endangered" && "🔴 Исчезающий"}
                              {verificationTest.languageInfo.endangermentStatus === "severely endangered" && "⚠️ Сильно исчезающий"}
                              {verificationTest.languageInfo.endangermentStatus === "critically endangered" && "🆘 Критически исчезающий"}
                            </Badge>
                          )}
                        </div>
                        {verificationTest.languageInfo.family && (
                          <p className="text-sm text-muted-foreground">
                            Языковая семья: {verificationTest.languageInfo.family}
                          </p>
                        )}
                        {verificationTest.languageInfo.totalSpeakers && (
                          <p className="text-sm text-muted-foreground">
                            Носителей: ~{verificationTest.languageInfo.totalSpeakers}
                          </p>
                        )}
                        {verificationTest.languageInfo.briefDescription && (
                          <p className="text-sm mt-2">{verificationTest.languageInfo.briefDescription}</p>
                        )}
                        {verificationTest.languageInfo.interestingFact && (
                          <p className="text-sm mt-2 italic text-primary">
                            ✨ {verificationTest.languageInfo.interestingFact}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* No questions needed - proceed directly */}
              {verificationTest && verificationTest.questions.length === 0 && (
                <div className="space-y-4">
                  <Alert>
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <AlertDescription>
                      <p className="font-medium">Дополнительные вопросы не требуются</p>
                      {verificationTest.noQuestionsReason && (
                        <p className="text-sm text-muted-foreground mt-1">{verificationTest.noQuestionsReason}</p>
                      )}
                    </AlertDescription>
                  </Alert>
                  <div className="flex justify-between pt-4">
                    <Button variant="ghost" onClick={onCancel}>
                      Отмена
                    </Button>
                    <Button onClick={() => performAnalysis(detectionResult?.detectedLanguage.name || languageInput, sampleText || undefined)}>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Создать языковой профиль
                    </Button>
                  </div>
                </div>
              )}

              {/* Test Questions */}
              {verificationTest && currentQuestion && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      Вопрос {currentQuestionIndex + 1} из {totalQuestions}
                    </span>
                    <Badge variant="outline">{currentQuestion.type}</Badge>
                  </div>
                  
                  <Progress value={(answeredCount / totalQuestions) * 100} />
                  
                  <Card className="bg-muted/50">
                    <CardContent className="pt-6">
                      <p className="font-medium mb-2">{currentQuestion.question}</p>
                      
                      {currentQuestion.hint && (
                        <p className="text-sm text-muted-foreground mb-4 italic">
                          💡 {currentQuestion.hint}
                        </p>
                      )}
                      
                      <RadioGroup
                        value={answers[currentQuestion.id] || ""}
                        onValueChange={(value) => handleAnswer(currentQuestion.id, value)}
                      >
                        {currentQuestion.options.map((option) => (
                          <div key={option.id} className="flex items-start space-x-2 p-2 rounded hover:bg-muted">
                            <RadioGroupItem value={option.id} id={`${currentQuestion.id}-${option.id}`} className="mt-0.5" />
                            <Label htmlFor={`${currentQuestion.id}-${option.id}`} className="flex-1 cursor-pointer">
                              <span className="font-medium">{option.text}</span>
                              {option.description && (
                                <span className="block text-sm text-muted-foreground">{option.description}</span>
                              )}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    </CardContent>
                  </Card>

                  {/* Question Navigation */}
                  <div className="flex justify-between">
                    <Button
                      variant="ghost"
                      onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
                      disabled={currentQuestionIndex === 0}
                    >
                      Назад
                    </Button>
                    
                    {currentQuestionIndex < totalQuestions - 1 ? (
                      <Button
                        onClick={() => setCurrentQuestionIndex(currentQuestionIndex + 1)}
                        disabled={!answers[currentQuestion.id]}
                      >
                        Далее <ChevronRight className="w-4 h-4 ml-1" />
                      </Button>
                    ) : (
                      <Button
                        onClick={submitVerification}
                        disabled={!allAnswered || isLoading}
                      >
                        {isLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                        )}
                        Подтвердить
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Skip verification option - only show if there are questions */}
              {verificationTest && verificationTest.questions.length > 0 && (
                <div className="flex justify-between pt-4 border-t">
                  <Button variant="ghost" onClick={onCancel}>
                    Отмена
                  </Button>
                  <Button variant="outline" onClick={skipVerification} disabled={isLoading}>
                    Пропустить вопросы
                  </Button>
                </div>
              )}
            </motion.div>
          )}

          {/* ANALYZING */}
          {step === "analyzing" && (
            <motion.div
              key="analyzing"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center py-8 gap-4"
            >
              <div className="relative">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
                <Globe className="w-6 h-6 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary/50" />
              </div>
              <p className="text-center">
                <span className="font-medium">Глубокий анализ языка</span>
                <br />
                <span className="text-sm text-muted-foreground">
                  Фонетика, грамматика, культурный контекст...
                </span>
              </p>
            </motion.div>
          )}

          {/* COMPLETE */}
          {step === "complete" && analysisResult && (
            <motion.div
              key="complete"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-3 text-green-600">
                <CheckCircle2 className="w-8 h-8" />
                <div>
                  <p className="font-semibold">Анализ завершён</p>
                  <p className="text-sm text-muted-foreground">
                    Уверенность: {Math.round(analysisResult.overallConfidence * 100)}%
                  </p>
                </div>
              </div>

              {/* Analysis Summary */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Card className="bg-muted/50">
                  <CardContent className="pt-4">
                    <p className="text-sm text-muted-foreground">Язык</p>
                    <p className="font-semibold">{analysisResult.languageIdentification.name}</p>
                    {analysisResult.languageIdentification.variant && (
                      <p className="text-sm">{analysisResult.languageIdentification.variant}</p>
                    )}
                  </CardContent>
                </Card>
                
                <Card className="bg-muted/50">
                  <CardContent className="pt-4">
                    <p className="text-sm text-muted-foreground">Языковая семья</p>
                    <p className="font-semibold">{analysisResult.languageIdentification.family || "—"}</p>
                    <p className="text-sm">{analysisResult.languageIdentification.subfamily || ""}</p>
                  </CardContent>
                </Card>
                
                <Card className="bg-muted/50">
                  <CardContent className="pt-4">
                    <p className="text-sm text-muted-foreground">Тип морфологии</p>
                    <p className="font-semibold">{analysisResult.morphologicalType?.type || "—"}</p>
                  </CardContent>
                </Card>
                
                <Card className="bg-muted/50">
                  <CardContent className="pt-4">
                    <p className="text-sm text-muted-foreground">Порядок слов</p>
                    <p className="font-semibold">{analysisResult.wordOrder?.basic || "—"}</p>
                  </CardContent>
                </Card>
              </div>

              {/* Uncertain areas warning */}
              {analysisResult.uncertainAreas && analysisResult.uncertainAreas.length > 0 && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    <p className="font-medium mb-1">Области с неполными данными:</p>
                    <ul className="text-sm list-disc list-inside">
                      {analysisResult.uncertainAreas.map((area, i) => (
                        <li key={i}>{area}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex justify-between pt-4">
                <Button variant="ghost" onClick={onCancel}>
                  Отмена
                </Button>
                <Button onClick={handleComplete} disabled={isLoading}>
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                  )}
                  Сохранить профиль
                </Button>
              </div>
            </motion.div>
          )}

          {/* ERROR */}
          {step === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
              
              <div className="flex justify-between">
                <Button variant="ghost" onClick={onCancel}>
                  Отмена
                </Button>
                <Button onClick={() => setStep("input")}>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Начать заново
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
