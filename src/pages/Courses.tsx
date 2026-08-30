import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { getTranslationLanguageName, getPlatformLanguage } from "@/lib/platformLanguage";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, FileText, Type, Loader2, Globe, Home, ChevronDown, ChevronRight, MoreVertical, Edit, Pencil, Trash2, BookOpen, GraduationCap, RefreshCw, Upload, ImageIcon, Search, GripVertical, Sparkles, CheckCircle2, Check, Rss } from "lucide-react";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { SEO } from "@/components/SEO";
import { FileUpload } from "@/components/courses/FileUpload";
import { TextInput } from "@/components/courses/TextInput";
import { AnalysisResult } from "@/components/courses/AnalysisResult";
import { MagicAnalyzingLoader } from "@/components/courses/MagicAnalyzingLoader";
import { AnalysisPreferences, AnalysisPreferencesData, defaultAnalysisPreferences } from "@/components/courses/AnalysisPreferences";
import { LanguageDetectionTest } from "@/components/courses/LanguageDetectionTest";
import { LanguageProfileSelector } from "@/components/courses/LanguageProfileSelector";
import { LanguageProfile, FullAnalysisResult, languageProfileService } from "@/services/languageProfileService";
import { resolveLanguageLabel } from "@/lib/languageNames";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import heroesGroup from "@/assets/characters/heroes-group.webp";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";
import { MyTeachers } from "@/components/courses/MyTeachers";
import { MaterialsSearch } from "@/components/courses/MaterialsSearch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { useCoursesCache } from "@/contexts/CoursesCacheContext";
import { TimeAgo } from "@/components/courses/TimeAgo";
import { StudentModulesView } from "@/components/courses/StudentModulesView";
import { ModuleTopicsPicker } from "@/components/courses/ModuleTopicsPicker";
import { WorkFormatPicker } from "@/components/courses/WorkFormatPicker";
import { AGE_GROUPS, normalizeAgeGroupCode } from "@/lib/ageGroups";
import { PublishToFeedDialog } from "@/components/feed/PublishToFeedDialog";

// Types for new hierarchy
interface Course {
  id: string;
  name: string;
  description: string | null;
  cover_color: string;
  language_profile_id: string | null;
  modules?: Module[];
  module_count?: number;
  total_words?: number;
}

interface Module {
  id: string;
  title: string;
  description: string | null;
  difficulty: string | null;
  is_public: boolean;
  course_id: string | null;
  cover_image_url: string | null;
  target_language: string;
  word_count?: number;
  lesson_count?: number;
}

type LanguageGroup = { key: string; profileId: string | null; courses: Course[] };

interface AnalysisData {
  detected_language: string;
  language_name: string;
  topic: string;
  difficulty_level: string;
  words: Array<{
    word: string;
    translation: string;
    transcription?: string;
    part_of_speech: string;
    difficulty: string;
    example_sentence?: string;
    example_translation?: string;
  }>;
}

// Floating letters for background
const floatingLetters = [
  { text: "Ә", position: "top-[15%] left-[5%]", size: "2rem", floatY: -12, duration: 5 },
  { text: "Ө", position: "top-[30%] right-[8%]", size: "1.8rem", floatY: 10, duration: 6 },
  { text: "Ү", position: "bottom-[25%] left-[3%]", size: "1.5rem", floatY: -8, duration: 7 },
  { text: "Ң", position: "bottom-[40%] right-[5%]", size: "1.6rem", floatY: 12, duration: 5.5 },
];

const courseColors = [
  "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e", 
  "#f97316", "#eab308", "#22c55e", "#14b8a6"
];

export default function Courses() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const {
    courses,
    setCourses,
    isLoading: isLoadingCourses,
    isRefreshing,
    loadError,
    lastFetchedAt,
    refresh,
  } = useCoursesCache();
  const fetchCourses = () => { void refresh(true); };
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [showCreateModule, setShowCreateModule] = useState(false);
  const [generateMiniAfterCreate, setGenerateMiniAfterCreate] = useState(false);
  const [showAnalyzer, setShowAnalyzer] = useState(false);
  const [showLanguageTest, setShowLanguageTest] = useState(false);
  const [showProfileSelector, setShowProfileSelector] = useState(false);

  // Open the language analyzer/selector when arriving here from onboarding.
  useEffect(() => {
    const state = location.state as { openLanguageAnalyzer?: boolean } | null;
    if (state?.openLanguageAnalyzer) {
      setShowProfileSelector(true);
      // Clear the flag so it doesn't re-trigger on back navigation.
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, navigate]);

  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [creatingCourseLanguageId, setCreatingCourseLanguageId] = useState<string | null>(null);
  const [expandedCourses, setExpandedCourses] = useState<Set<string>>(new Set());
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);

  const [showMaterialsSearch, setShowMaterialsSearch] = useState(false);

  // Course form (language container)
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseDescription, setNewCourseDescription] = useState("");
  const [newCourseColor, setNewCourseColor] = useState(courseColors[0]);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  // Module form (learning content)
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [newModuleDescription, setNewModuleDescription] = useState("");
  const [newModuleDifficulty, setNewModuleDifficulty] = useState("A1");
  const [newModuleTopics, setNewModuleTopics] = useState<string[]>([]);
  const [newModuleWorkFormat, setNewModuleWorkFormat] = useState<string[]>([]);
  const [newModuleAgeGroup, setNewModuleAgeGroup] = useState<string>("none");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  // Module edit
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [editingModuleCourseId, setEditingModuleCourseId] = useState<string | null>(null);
  const [editModuleTitle, setEditModuleTitle] = useState("");
  const [editModuleDescription, setEditModuleDescription] = useState("");
  const [editModuleDifficulty, setEditModuleDifficulty] = useState("A1");
  const [editModuleTopics, setEditModuleTopics] = useState<string[]>([]);
  const [editModuleWorkFormat, setEditModuleWorkFormat] = useState<string[]>([]);
  const [editModuleAgeGroup, setEditModuleAgeGroup] = useState<string>("none");
  
  const [analysisPreferences, setAnalysisPreferences] = useState<AnalysisPreferencesData>(defaultAnalysisPreferences);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[] | null>(null);
  
  // Language profile state
  const [languageProfile, setLanguageProfile] = useState<LanguageProfile | null>(null);
  const [languageAnalysis, setLanguageAnalysis] = useState<FullAnalysisResult | null>(null);
  const [profilesById, setProfilesById] = useState<Record<string, LanguageProfile>>({});
  const [lockedLanguage, setLockedLanguage] = useState<{ code: string; name: string } | null>(null);

  // Load all language profiles once to map course -> {language_code, language_name}
  useEffect(() => {
    if (!user) return;
    languageProfileService.getAllProfiles().then((list) => {
      const map: Record<string, LanguageProfile> = {};
      for (const p of list) if (p.id) map[p.id] = p;
      setProfilesById(map);
    }).catch(() => { /* non-fatal */ });
  }, [user]);
  const [isCreating, setIsCreating] = useState(false);
  
  // Module cover regeneration state
  const [regeneratingModuleId, setRegeneratingModuleId] = useState<string | null>(null);
  const [uploadingModuleId, setUploadingModuleId] = useState<string | null>(null);
  const moduleFileInputRef = useRef<HTMLInputElement>(null);
  const [targetModuleId, setTargetModuleId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ moduleId: string; courseId: string; title: string } | null>(null);
  const [publishModule, setPublishModule] = useState<Module | null>(null);
  const [deleteLanguageConfirm, setDeleteLanguageConfirm] = useState<{ profileId: string; name: string; courseIds: string[] } | null>(null);
  const [completedModuleIds, setCompletedModuleIds] = useState<Set<string>>(new Set());

  // Fetch modules the student has completed as teacher assignments
  useEffect(() => {
    if (!user) { setCompletedModuleIds(new Set()); return; }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("student_assignments")
        .select("module_id, assignment_type, is_completed")
        .eq("student_id", user.id)
        .eq("assignment_type", "course")
        .eq("is_completed", true);
      if (cancelled) return;
      const ids = new Set<string>();
      for (const a of data || []) {
        if (a.module_id) ids.add(a.module_id);
      }
      if (!cancelled) setCompletedModuleIds(ids);
    })();
    return () => { cancelled = true; };
  }, [user]);

  // Determine if the current user is a student (no teacher/moderator role).
  // Students get the inline expandable module view; teachers keep the editing grid.
  const [isStudent, setIsStudent] = useState<boolean>(false);
  useEffect(() => {
    if (!user) { setIsStudent(false); return; }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (cancelled) return;
      const elevated = (data || []).some((r) => r.role === "teacher" || r.role === "moderator");
      setIsStudent(!elevated);
    })();
    return () => { cancelled = true; };
  }, [user]);



  const languageOrderKey = user ? `tolk:languageOrder:${user.id}` : "tolk:languageOrder:anon";
  const [languageOrder, setLanguageOrder] = useState<string[]>(() => {
    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem(languageOrderKey) : null;
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });
  useEffect(() => {
    try {
      const raw = localStorage.getItem(languageOrderKey);
      setLanguageOrder(raw ? JSON.parse(raw) : []);
    } catch { setLanguageOrder([]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [languageOrderKey]);
  const persistLanguageOrder = (next: string[]) => {
    setLanguageOrder(next);
    try { localStorage.setItem(languageOrderKey, JSON.stringify(next)); } catch {}
  };
  // Remember the last opened language to restore it on the next visit
  const lastOpenedLanguageKey = user ? `tolk:lastOpenedLanguage:${user.id}` : "tolk:lastOpenedLanguage:anon";
  const [lastOpenedLanguage, setLastOpenedLanguage] = useState<string | null>(() => {
    try {
      return typeof window !== "undefined" ? localStorage.getItem(lastOpenedLanguageKey) : null;
    } catch { return null; }
  });
  const persistLastOpenedLanguage = (profileId: string | null) => {
    if (!profileId) {
      setLastOpenedLanguage(null);
      try { localStorage.removeItem(lastOpenedLanguageKey); } catch {}
      return;
    }
    setLastOpenedLanguage(profileId);
    try { localStorage.setItem(lastOpenedLanguageKey, profileId); } catch {}
  };

  // Group courses by language for the header dropdown and language tabs
  const languageGroups = useMemo(() => {
    const groupsMap = new Map<string, LanguageGroup>();
    for (const c of courses) {
      const key = c.language_profile_id || "__none__";
      if (!groupsMap.has(key)) {
        groupsMap.set(key, { key, profileId: c.language_profile_id, courses: [] });
      }
      groupsMap.get(key)!.courses.push(c);
    }
    const orderIndex = new Map(languageOrder.map((k, i) => [k, i]));
    return Array.from(groupsMap.values()).sort((a, b) => {
      const ia = orderIndex.has(a.key) ? orderIndex.get(a.key)! : Number.MAX_SAFE_INTEGER;
      const ib = orderIndex.has(b.key) ? orderIndex.get(b.key)! : Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  }, [courses, languageOrder]);

  const activeGroup = useMemo(() => {
    if (languageGroups.length === 0) return null;
    const activeCourse = courses.find(c => c.id === activeCourseId);
    if (activeCourse) {
      const key = activeCourse.language_profile_id || "__none__";
      return languageGroups.find(g => g.key === key) || languageGroups[0];
    }
    if (lastOpenedLanguage) {
      const target = languageGroups.find(g => g.key === lastOpenedLanguage);
      if (target) return target;
    }
    return languageGroups[0];
  }, [courses, activeCourseId, lastOpenedLanguage, languageGroups]);

  const activeKey = activeGroup?.key || "__none__";

  const getGroupDisplay = (group: LanguageGroup | null) => {
    if (!group) return { name: "Языки", flagUrl: null, moduleCount: 0 };
    const profile = group.profileId ? profilesById[group.profileId] : null;
    const name = resolveLanguageLabel(
      profile?.language_code,
      profile?.language_name || group.courses[0]?.name || "Без языка",
      getPlatformLanguage(),
    );
    const flagUrl = getLanguageFlagUrl(profile?.language_code);
    const moduleCount = group.courses.reduce((acc, c) => acc + (c.module_count || 0), 0);
    return { name, flagUrl, moduleCount };
  };
  const activeGroupDisplay = getGroupDisplay(activeGroup);
  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  // Auto-expand all courses on desktop only — keep mobile compact
  useEffect(() => {
    if (courses.length > 0) {
      const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
      if (isMobile) return;
      setExpandedCourses(prev => {
        if (prev.size > 0) return prev;
        return new Set(courses.map(c => c.id));
      });
    }
  }, [courses]);

  // Restore the last opened language on first load, or fall back to the first course
  useEffect(() => {
    if (courses.length === 0) {
      setActiveCourseId(null);
      return;
    }
    if (activeCourseId && courses.some(c => c.id === activeCourseId)) return;
    const target = lastOpenedLanguage
      ? courses.find(c => c.language_profile_id === lastOpenedLanguage)
      : null;
    setActiveCourseId(target?.id ?? courses[0].id);
  }, [courses, activeCourseId, lastOpenedLanguage]);

  // Persist the active language whenever the selected course changes
  useEffect(() => {
    if (!activeCourseId || courses.length === 0) return;
    const activeCourse = courses.find(c => c.id === activeCourseId);
    if (!activeCourse) return;
    persistLastOpenedLanguage(activeCourse.language_profile_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCourseId, courses]);

  // Auto-show course creation for new users (only after first successful fetch)
  useEffect(() => {
    if (lastFetchedAt && !loadError && courses.length === 0 && user) {
      setShowProfileSelector(true);
    }
  }, [lastFetchedAt, courses, user, loadError]);

  // Show toast on background refresh failure (cache provider only sets loadError when no data)
  useEffect(() => {
    if (loadError) {
      toast({
        title: "Ошибка",
        description: "Не удалось загрузить папки",
        variant: "destructive",
      });
    }
  }, [loadError, toast]);

  const toggleCourse = (courseId: string) => {
    setExpandedCourses(prev => {
      const next = new Set(prev);
      if (next.has(courseId)) {
        next.delete(courseId);
      } else {
        next.add(courseId);
      }
      return next;
    });
  };

  const handleCoursesDragEnd = async (result: DropResult) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const reordered = Array.from(courses);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    setCourses(reordered);

    try {
      const updates = reordered.map((c, idx) =>
        supabase.from("courses").update({ order_index: idx }).eq("id", c.id)
      );
      const results = await Promise.all(updates);
      const firstError = results.find(r => r.error)?.error;
      if (firstError) throw firstError;
    } catch (error) {
      console.error("Reorder error:", error);
      toast({ title: "Ошибка", description: "Не удалось сохранить порядок", variant: "destructive" });
      fetchCourses();
    }
  };

  const handleModuleDragEnd = async (result: DropResult) => {
    if (!result.destination) return;
    const sourceCourseId = result.source.droppableId;
    const destCourseId = result.destination.droppableId;
    if (sourceCourseId === destCourseId) return; // Reorder within course not supported yet

    const moduleId = result.draggableId;

    // Optimistic update
    let movedModule: any = null;
    setCourses(prev => prev.map(c => {
      if (c.id === sourceCourseId && c.modules) {
        const idx = c.modules.findIndex(m => m.id === moduleId);
        if (idx === -1) return c;
        movedModule = c.modules[idx];
        const nextModules = [...c.modules];
        nextModules.splice(idx, 1);
        return {
          ...c,
          modules: nextModules,
          module_count: Math.max((c.module_count || 1) - 1, 0),
          total_words: Math.max((c.total_words || 0) - (movedModule.word_count || 0), 0),
        };
      }
      return c;
    }));

    if (!movedModule) return;

    setCourses(prev => prev.map(c => {
      if (c.id === destCourseId) {
        const existing = c.modules || [];
        return {
          ...c,
          modules: [...existing, movedModule],
          module_count: (c.module_count || 0) + 1,
          total_words: (c.total_words || 0) + (movedModule.word_count || 0),
        };
      }
      return c;
    }));

    try {
      const { error } = await supabase
        .from("modules")
        .update({ course_id: destCourseId })
        .eq("id", moduleId);
      if (error) throw error;
      toast({ title: "Модуль перемещён" });
    } catch (error) {
      console.error("Move module error:", error);
      toast({ title: "Ошибка", description: "Не удалось переместить модуль", variant: "destructive" });
      fetchCourses();
    }
  };



  const analyzeText = async (text: string, preferences?: AnalysisPreferencesData) => {
    setIsAnalyzing(true);
    setAnalysisData(null);
    setSelectedWords([]);

    try {
      const requestBody: Record<string, unknown> = { 
        text, 
        preferences: preferences || analysisPreferences,
        translationLanguage: getTranslationLanguageName(),
      };

      if (languageProfile) {
        requestBody.languageProfile = {
          language_name: languageProfile.language_name,
          language_code: languageProfile.language_code,
          language_family: languageProfile.language_family,
          morphological_type: languageProfile.morphological_type,
          word_order: languageProfile.word_order,
          writing_system: languageProfile.writing_system,
          grammatical_categories: languageProfile.grammatical_categories,
          phonetic_system: languageProfile.phonetic_system,
          core_vocabulary: languageProfile.core_vocabulary,
          cultural_context: languageProfile.cultural_context,
          learning_sequence: languageProfile.learning_sequence,
          common_difficulties: languageProfile.common_difficulties,
          typical_mistakes: languageProfile.typical_mistakes,
        };
      }

      const { data, error } = await supabase.functions.invoke("analyze-text", {
        body: requestBody,
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setAnalysisData(data);
      setSelectedWords(data.words.map((w: { word: string }) => w.word));
      if (data.topic && !newModuleTitle) setNewModuleTitle(data.topic);
      setPendingText(null);
      setPendingFile(null);

      toast({
        title: "Анализ завершён! 🎉",
        description: `Найдено ${data.words.length} слов на ${data.language_name}`,
      });
    } catch (error) {
      console.error("Analysis error:", error);
      toast({
        title: "Ошибка анализа",
        description: error instanceof Error ? error.message : "Попробуйте позже",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTextSubmit = (text: string) => {
    setPendingText(text);
    setPendingFile(null);
  };

  const handleDirectWords = (words: Array<{ word: string; translation: string }>) => {
    // Convert direct words to analysis data format
    const directAnalysisData = {
      detected_language: languageProfile?.language_code || "unknown",
      language_name: languageProfile?.language_name || "Неизвестный язык",
      topic: "Пользовательский список слов",
      difficulty_level: "A1",
      words: words.map(w => ({
        word: w.word,
        translation: w.translation,
        transcription: "",
        part_of_speech: "unknown",
        difficulty: "A1",
        example_sentence: "",
        example_translation: "",
      })),
    };
    
    setAnalysisData(directAnalysisData);
    setSelectedWords(words.map(w => w.word));
    setPendingText(null);
    setPendingFile(null);
    
    toast({
      title: "Слова добавлены! 🎉",
      description: `Добавлено ${words.length} слов`,
    });
  };

  const startAnalysis = () => {
    if (pendingText) {
      analyzeText(pendingText, analysisPreferences);
    } else if (pendingFile) {
      processFileWithPreferences(pendingFile);
    } else if (pendingFiles && pendingFiles.length > 0) {
      processMultipleFilesWithPreferences(pendingFiles);
    }
  };

  const handleFileContent = (content: string, _fileName: string) => {
    setPendingText(content);
    setPendingFile(null);
  };

  const handleFileUpload = async (file: File) => {
    setPendingFile(file);
    setPendingText(null);
  };

  const handleMultipleFilesUpload = (files: File[]) => {
    setPendingFiles(files);
    setPendingText(null);
    setPendingFile(null);
  };

  const processMultipleFilesWithPreferences = async (files: File[]) => {
    setIsAnalyzing(true);
    setAnalysisData(null);
    setSelectedWords([]);

    try {
      const extractedTexts: string[] = [];

      for (const file of files) {
        const textExtensions = ['.txt', '.csv', '.md', '.json', '.xml', '.html'];
        const textMimeTypes = ['text/', 'application/json', 'application/xml'];
        const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
        const isText = textExtensions.includes(ext) || textMimeTypes.some(t => file.type.startsWith(t));

        if (isText) {
          const content = await file.text();
          extractedTexts.push(content);
        } else {
          const formData = new FormData();
          formData.append('file', file);

          const session = await supabase.auth.getSession();
          const extractResponse = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-text`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${session.data.session?.access_token}`,
              },
              body: formData,
            }
          );

          if (!extractResponse.ok) {
            const errorData = await extractResponse.json();
            console.error(`Error extracting ${file.name}:`, errorData.error);
            toast({
              title: `Ошибка: ${file.name}`,
              description: errorData.error || 'Не удалось извлечь текст',
              variant: "destructive",
            });
            continue;
          }

          const extractData = await extractResponse.json();
          if (extractData.text) {
            extractedTexts.push(extractData.text);
          }
        }
      }

      if (extractedTexts.length === 0) {
        throw new Error('Не удалось извлечь текст ни из одного файла');
      }

      const combinedText = extractedTexts.join('\n\n---\n\n');

      toast({
        title: "Текст извлечён! 📄",
        description: `Обработано ${files.length} файлов, ${combinedText.length} символов`,
      });

      const requestBody: Record<string, unknown> = { 
        text: combinedText, 
        preferences: analysisPreferences,
        translationLanguage: getTranslationLanguageName(),
      };

      if (languageProfile) {
        requestBody.languageProfile = {
          language_name: languageProfile.language_name,
          language_code: languageProfile.language_code,
          language_family: languageProfile.language_family,
          morphological_type: languageProfile.morphological_type,
          word_order: languageProfile.word_order,
          writing_system: languageProfile.writing_system,
          grammatical_categories: languageProfile.grammatical_categories,
          phonetic_system: languageProfile.phonetic_system,
          core_vocabulary: languageProfile.core_vocabulary,
          cultural_context: languageProfile.cultural_context,
          learning_sequence: languageProfile.learning_sequence,
          common_difficulties: languageProfile.common_difficulties,
          typical_mistakes: languageProfile.typical_mistakes,
        };
      }

      const { data, error } = await supabase.functions.invoke("analyze-text", {
        body: requestBody,
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setAnalysisData(data);
      setSelectedWords(data.words.map((w: { word: string }) => w.word));
      if (data.topic && !newModuleTitle) setNewModuleTitle(data.topic);
      setPendingFiles(null);

      toast({
        title: "Анализ завершён! 🎉",
        description: `Найдено ${data.words.length} слов на ${data.language_name}`,
      });
    } catch (error) {
      console.error("Multi-file processing error:", error);
      toast({
        title: "Ошибка обработки файлов",
        description: error instanceof Error ? error.message : "Попробуйте другие файлы",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const processFileWithPreferences = async (file: File) => {
    setIsAnalyzing(true);
    setAnalysisData(null);
    setSelectedWords([]);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const extractResponse = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-text`,
        {
          method: 'POST',
          body: formData,
        }
      );

      if (!extractResponse.ok) {
        const errorData = await extractResponse.json();
        throw new Error(errorData.error || 'Ошибка извлечения текста');
      }

      const extractData = await extractResponse.json();
      
      if (!extractData.text) {
        throw new Error('Не удалось извлечь текст из файла');
      }

      toast({
        title: "Текст извлечён! 📄",
        description: `Извлечено ${extractData.text.length} символов`,
      });

      const requestBody: Record<string, unknown> = { 
        text: extractData.text, 
        preferences: analysisPreferences,
        translationLanguage: getTranslationLanguageName(),
      };

      if (languageProfile) {
        requestBody.languageProfile = {
          language_name: languageProfile.language_name,
          language_code: languageProfile.language_code,
          language_family: languageProfile.language_family,
          morphological_type: languageProfile.morphological_type,
          word_order: languageProfile.word_order,
          writing_system: languageProfile.writing_system,
          grammatical_categories: languageProfile.grammatical_categories,
          phonetic_system: languageProfile.phonetic_system,
          core_vocabulary: languageProfile.core_vocabulary,
          cultural_context: languageProfile.cultural_context,
          learning_sequence: languageProfile.learning_sequence,
          common_difficulties: languageProfile.common_difficulties,
          typical_mistakes: languageProfile.typical_mistakes,
        };
      }

      const { data, error } = await supabase.functions.invoke("analyze-text", {
        body: requestBody,
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setAnalysisData(data);
      setSelectedWords(data.words.map((w: { word: string }) => w.word));
      if (data.topic && !newModuleTitle) setNewModuleTitle(data.topic);
      setPendingFile(null);

      toast({
        title: "Анализ завершён! 🎉",
        description: `Найдено ${data.words.length} слов на ${data.language_name}`,
      });
    } catch (error) {
      console.error("File processing error:", error);
      toast({
        title: "Ошибка обработки файла",
        description: error instanceof Error ? error.message : "Попробуйте другой файл",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleWordSelection = (word: string) => {
    setSelectedWords((prev) =>
      prev.includes(word)
        ? prev.filter((w) => w !== word)
        : [...prev, word]
    );
  };

  // Handler for language profile completion - creates course automatically
  const handleLanguageProfileComplete = async (profile: LanguageProfile, analysis: FullAnalysisResult) => {
    setLanguageProfile(profile);
    setLanguageAnalysis(analysis);
    setShowLanguageTest(false);
    
    // Auto-create course with this language profile
    setIsCreating(true);
    try {
      const { data: newCourse, error } = await supabase
        .from("courses")
        .insert({
          owner_id: user?.id,
          name: profile.language_name,
          description: `Курс изучения ${profile.language_variant || profile.language_name}`,
          cover_color: courseColors[Math.floor(Math.random() * courseColors.length)],
          language_profile_id: profile.id,
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Папка создана! 🎉",
        description: `Теперь добавьте модули для курса ${profile.language_name}`,
      });

      fetchCourses();
      
      // Open analyzer to add first module
      setSelectedCourseId(newCourse.id);
      setShowAnalyzer(true);
      
    } catch (error) {
      console.error("Error creating course:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось создать папку",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  // Handler for selecting existing profile
  const handleSelectExistingProfile = (profile: LanguageProfile) => {
    setLanguageProfile(profile);
    setShowProfileSelector(false);
    
    // Check if course for this profile already exists
    const existingCourse = courses.find(c => c.language_profile_id === profile.id);
    if (existingCourse) {
      toast({
        title: "Папка уже существует",
        description: `Добавьте модуль в папку "${existingCourse.name}"`,
      });
      setSelectedCourseId(existingCourse.id);
      setShowAnalyzer(true);
    } else {
      // Create new course with this profile
      handleLanguageProfileComplete(profile, {} as FullAnalysisResult);
    }
  };

  // Handler for creating new profile
  const handleCreateNewProfile = () => {
    setLockedLanguage(null);
    setShowProfileSelector(false);
    setShowLanguageTest(true);
  };

  // Handler for creating new dialect of an existing language
  const handleCreateDialect = (locked: { code: string; name: string }) => {
    setLockedLanguage(locked);
    setShowProfileSelector(false);
    setShowLanguageTest(true);
  };

  // Handler for "Add to module" from analyzer
  const handleAddToModule = (generateMini = false) => {
    if (!analysisData) {
      toast({
        title: "Нет данных",
        description: "Сначала проанализируйте текст",
        variant: "destructive",
      });
      return;
    }

    setGenerateMiniAfterCreate(generateMini);
    setShowAnalyzer(false);
    const detected = (analysisData?.difficulty_level || "").toUpperCase();
    if (["A1", "A2", "B1", "B2", "C1", "C2"].includes(detected)) {
      setNewModuleDifficulty(detected);
    }
    setShowCreateModule(true);
  };

  const createModule = async () => {
    if (!newModuleTitle.trim()) {
      toast({
        title: "Ошибка",
        description: "Введите название модуля",
        variant: "destructive",
      });
      return;
    }

    if (!selectedCourseId) {
      toast({
        title: "Ошибка",
        description: "Выберите папку для модуля",
        variant: "destructive",
      });
      return;
    }

    setIsCreating(true);

    try {
      // Ensure we have language profile from course if not already set
      let targetLang = languageProfile?.language_code;
      if (!targetLang && selectedCourseId) {
        const course = courses.find(c => c.id === selectedCourseId);
        if (course?.language_profile_id) {
          const { data: profileData } = await supabase
            .from("language_profiles")
            .select("language_code")
            .eq("id", course.language_profile_id)
            .single();
          if (profileData) {
            targetLang = profileData.language_code;
          }
        }
      }

      if (!targetLang) {
        toast({
          title: "Не определён язык",
          description: "У выбранной папки нет языкового профиля. Откройте папку и задайте язык.",
          variant: "destructive",
        });
        setIsCreating(false);
        return;
      }

      const { data: module, error: moduleError } = await supabase
        .from("modules")
        .insert({
          title: newModuleTitle,
          description: newModuleDescription || null,
          difficulty: newModuleDifficulty as "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
          owner_id: user?.id,
          course_id: selectedCourseId,
          target_language: targetLang,
          native_language: getPlatformLanguage(),
          topics: newModuleTopics,
          work_format: newModuleWorkFormat,
          age_group: newModuleAgeGroup === "none" ? null : newModuleAgeGroup,
        } as never)
        .select()
        .single();

      if (moduleError) throw moduleError;

      // Add words to module if we have analysis data
      const wordsToAdd = analysisData && selectedWords.length > 0
        ? analysisData.words
            .filter((w) => selectedWords.includes(w.word))
            .map((w) => ({
              module_id: module.id,
              word: w.word,
              translation: w.translation,
              transcription: w.transcription || null,
              example_sentence: w.example_sentence || null,
              example_translation: w.example_translation || null,
              difficulty: w.difficulty as "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
            }))
        : [];

      if (wordsToAdd.length > 0) {
        const { error: wordsError } = await supabase
          .from("words")
          .insert(wordsToAdd);

        if (wordsError) throw wordsError;
      }

      // If module was created from a source text, save it as a teacher material
      if (pendingText && pendingText.trim().length > 0) {
        try {
          await supabase.from("module_materials").insert({
            module_id: module.id,
            owner_id: user?.id,
            material_type: "text",
            title: "Исходный текст модуля",
            content: pendingText.trim(),
            order_index: 0,
          });
        } catch (e) {
          console.log("Source text save skipped:", e);
        }
      }

      // Auto-generate cover if words were added
      if (wordsToAdd.length > 0 && targetLang) {
        try {
          const { data: coverData } = await supabase.functions.invoke("generate-cover", {
            body: {
              language: targetLang,
              languageName: newModuleTitle,
              topic: newModuleDescription || newModuleTitle,
              words: wordsToAdd.slice(0, 10).map((w) => ({ word: w.word })),
            },
          });

          if (coverData?.imageUrl) {
            await supabase
              .from("modules")
              .update({ cover_image_url: coverData.imageUrl })
              .eq("id", module.id);
          }
        } catch (coverError) {
          console.log("Cover generation skipped:", coverError);
          // Non-blocking - cover generation is optional
        }
      }

      toast({
        title: "Модуль создан! 🎉",
        description: `Добавлено ${selectedWords.length} слов`,
      });

      const createdModuleId = module.id;
      const shouldGenerateMini = generateMiniAfterCreate;

      // Reset state
      setShowCreateModule(false);
      setShowAnalyzer(false);
      setAnalysisData(null);
      setSelectedWords([]);
      setNewModuleTitle("");
      setNewModuleDescription("");
      setNewModuleDifficulty("A1");
      setNewModuleTopics([]);
      setLanguageProfile(null);
      setLanguageAnalysis(null);
      setSelectedCourseId(null);
      setGenerateMiniAfterCreate(false);

      fetchCourses();

      if (shouldGenerateMini && createdModuleId) {
        navigate(`/course/${createdModuleId}?generateMiniCourse=1`);
        return;
      }
    } catch (error) {
      console.error("Error creating module:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось создать модуль",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const openEditModule = (module: Module, courseId?: string) => {
    setEditingModule(module);
    setEditingModuleCourseId(courseId || module.course_id || null);
    setEditModuleTitle(module.title);
    setEditModuleDescription(module.description || "");
    setEditModuleDifficulty(module.difficulty || "A1");
    setEditModuleTopics(((module as unknown as { topics?: string[] }).topics) || []);
    setEditModuleWorkFormat(((module as unknown as { work_format?: string[] }).work_format) || []);
    setEditModuleAgeGroup(
      normalizeAgeGroupCode((module as unknown as { age_group?: string | null }).age_group) || "none"
    );
  };

  const updateModule = async () => {
    if (!editingModule || !editModuleTitle.trim()) {
      toast({
        title: "Ошибка",
        description: "Введите название модуля",
        variant: "destructive",
      });
      return;
    }

    setIsCreating(true);
    try {
      const { error } = await supabase
        .from("modules")
        .update({
          title: editModuleTitle.trim(),
          description: editModuleDescription || null,
          difficulty: editModuleDifficulty as "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
          topics: editModuleTopics,
          work_format: editModuleWorkFormat,
          age_group: editModuleAgeGroup === "none" ? null : editModuleAgeGroup,
        } as never)
        .eq("id", editingModule.id);

      if (error) throw error;

      toast({ title: "Модуль обновлён! ✏️" });
      setEditingModule(null);
      setEditModuleTitle("");
      setEditModuleDescription("");
      setEditModuleDifficulty("A1");
      setEditModuleTopics([]);
      setEditModuleWorkFormat([]);
      fetchCourses();
    } catch (error) {
      console.error("Error updating module:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось обновить модуль",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const deleteCourse = async (courseId: string) => {
    try {
      // First update modules to have no course
      await supabase
        .from("modules")
        .update({ course_id: null })
        .eq("course_id", courseId);

      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", courseId);

      if (error) throw error;

      toast({ title: "Папка удалена" });
      fetchCourses();
    } catch (error) {
      console.error("Error deleting course:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось удалить папку",
        variant: "destructive",
      });
    }
  };

  const deleteLanguage = async (profileId: string, courseIds: string[]) => {
    try {
      if (courseIds.length > 0) {
        // Unlink modules from these courses
        await supabase
          .from("modules")
          .update({ course_id: null })
          .in("course_id", courseIds);

        // Delete all courses tied to this language
        const { error: courseErr } = await supabase
          .from("courses")
          .delete()
          .in("id", courseIds);
        if (courseErr) throw courseErr;
      }

      // Delete the language profile itself
      const { error: profileErr } = await supabase
        .from("language_profiles")
        .delete()
        .eq("id", profileId);
      if (profileErr) throw profileErr;

      toast({ title: "Язык удалён" });
      setProfilesById(prev => {
        const next = { ...prev };
        delete next[profileId];
        return next;
      });
      setActiveCourseId(null);
      fetchCourses();
    } catch (error) {
      console.error("Error deleting language:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось удалить язык",
        variant: "destructive",
      });
    }
  };




  const updateCourse = async () => {
    if (!newCourseName.trim()) return;

    try {
      if (editingCourse) {
        const { error } = await supabase
          .from("courses")
          .update({
            name: newCourseName.trim(),
            description: newCourseDescription || null,
            cover_color: newCourseColor,
          })
          .eq("id", editingCourse.id);

        if (error) throw error;
        toast({ title: "Папка обновлена! ✏️" });
      } else {
        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (userErr || !userData.user) throw userErr || new Error("Не авторизован");

        const { error } = await supabase
          .from("courses")
          .insert({
            owner_id: userData.user.id,
            name: newCourseName.trim(),
            description: newCourseDescription || null,
            cover_color: newCourseColor,
            language_profile_id: creatingCourseLanguageId,
          });

        if (error) throw error;
        toast({ title: "Папка создана! 🎉" });

      }

      setShowCreateCourse(false);
      setEditingCourse(null);
      setCreatingCourseLanguageId(null);
      setNewCourseName("");
      setNewCourseDescription("");

      fetchCourses();
    } catch (error) {
      console.error("Error saving course:", error);
      toast({
        title: "Ошибка",
        description: editingCourse ? "Не удалось обновить папку" : "Не удалось создать папку",
        variant: "destructive",
      });
    }
  };


  const openEditCourse = (course: Course) => {
    setEditingCourse(course);
    setNewCourseName(course.name);
    setNewCourseDescription(course.description || "");
    setNewCourseColor(course.cover_color);
    setShowCreateCourse(true);
  };

  const startNewModuleInCourse = async (courseId: string) => {
    const course = courses.find(c => c.id === courseId);
    
    // Always set the course ID first
    setSelectedCourseId(courseId);
    
    if (course?.language_profile_id) {
      try {
        // Fetch the language profile synchronously before opening analyzer
        const { data, error } = await supabase
          .from("language_profiles")
          .select("*")
          .eq("id", course.language_profile_id)
          .single();
        
        if (!error && data) {
          setLanguageProfile(data as unknown as LanguageProfile);
        }
      } catch (err) {
        console.error("Error fetching language profile:", err);
      }
    }
    
    // Open analyzer after profile is loaded
    setShowAnalyzer(true);
  };

  // Module cover regeneration
  const regenerateModuleCover = async (module: Module, courseId: string) => {
    // Get words for this module
    const { data: wordsData } = await supabase
      .from("words")
      .select("word")
      .eq("module_id", module.id)
      .limit(10);
    
    if (!wordsData || wordsData.length === 0) {
      toast({
        title: "Нет слов",
        description: "Добавьте слова в модуль для генерации обложки",
        variant: "destructive",
      });
      return;
    }

    setRegeneratingModuleId(module.id);
    
    try {
      toast({
        title: "Генерируем обложку... 🎨",
        description: "Это займёт несколько секунд",
      });

      const { data, error } = await supabase.functions.invoke("generate-cover", {
        body: {
          language: module.target_language,
          languageName: module.title,
          topic: module.description || module.title,
          words: wordsData,
        },
      });

      if (error) throw error;

      if (data?.imageUrl) {
        // Update the module cover in DB
        await supabase
          .from("modules")
          .update({ cover_image_url: data.imageUrl })
          .eq("id", module.id);

        // Update local state
        setCourses(prev => prev.map(c => {
          if (c.id === courseId && c.modules) {
            return {
              ...c,
              modules: c.modules.map(m => 
                m.id === module.id ? { ...m, cover_image_url: data.imageUrl } : m
              )
            };
          }
          return c;
        }));

        setEditingModule(prev => prev && prev.id === module.id ? { ...prev, cover_image_url: data.imageUrl } : prev);

        toast({
          title: "Обложка обновлена! 🎉",
          description: "Новая обложка успешно сгенерирована",
        });
      }
    } catch (error) {
      console.error("Error regenerating cover:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось сгенерировать обложку",
        variant: "destructive",
      });
    } finally {
      setRegeneratingModuleId(null);
    }
  };

  // Module cover upload
  const handleModuleCoverUpload = async (event: React.ChangeEvent<HTMLInputElement>, moduleId: string, courseId: string) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingModuleId(moduleId);

    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${moduleId}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("course-covers")
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("course-covers")
        .getPublicUrl(fileName);

      // Update module in DB
      await supabase
        .from("modules")
        .update({ cover_image_url: publicUrl })
        .eq("id", moduleId);

      // Update local state
      setCourses(prev => prev.map(c => {
        if (c.id === courseId && c.modules) {
          return {
            ...c,
            modules: c.modules.map(m => 
              m.id === moduleId ? { ...m, cover_image_url: publicUrl } : m
            )
          };
        }
        return c;
      }));

      setEditingModule(prev => prev && prev.id === moduleId ? { ...prev, cover_image_url: publicUrl } : prev);

      toast({
        title: "Обложка загружена! 📷",
        description: "Изображение успешно установлено",
      });
    } catch (error) {
      console.error("Error uploading cover:", error);
      toast({
        title: "Ошибка загрузки",
        description: "Не удалось загрузить изображение",
        variant: "destructive",
      });
    } finally {
      setUploadingModuleId(null);
      if (moduleFileInputRef.current) {
        moduleFileInputRef.current.value = "";
      }
    }
  };

  const triggerModuleFileUpload = (moduleId: string) => {
    setTargetModuleId(moduleId);
    setTimeout(() => {
      moduleFileInputRef.current?.click();
    }, 0);
  };

  const deleteModule = async (moduleId: string, courseId: string) => {
    try {
      const { error } = await supabase.from("modules").delete().eq("id", moduleId);
      if (error) throw error;

      // Update local state
      setCourses(prev => prev.map(c => {
        if (c.id === courseId && c.modules) {
          return {
            ...c,
            modules: c.modules.filter(m => m.id !== moduleId),
            module_count: (c.module_count || 1) - 1
          };
        }
        return c;
      }));

      toast({
        title: "Модуль удалён",
        description: "Модуль успешно удалён",
      });
    } catch (error) {
      console.error("Error deleting module:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось удалить модуль",
        variant: "destructive",
      });
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primary">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-primary overflow-hidden relative">
      <SEO title="Мои курсы — ТОЛКЪ" description="Создавайте, изучайте и управляйте языковыми курсами на платформе ТОЛКЪ." path="/courses" noindex />
      {/* Floating letters background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {floatingLetters.map((item, index) => (
          <motion.div
            key={index}
            animate={{ 
              opacity: [0.15, 0.3, 0.15],
              y: [0, item.floatY, 0],
            }}
            transition={{ duration: item.duration, repeat: Infinity }}
            className={`absolute ${item.position} text-white font-bold select-none`}
            style={{ fontSize: item.size }}
          >
            {item.text}
          </motion.div>
        ))}
        
        <motion.div 
          animate={{ y: [0, -15, 0] }}
          transition={{ duration: 5, repeat: Infinity }}
          className="absolute top-24 right-[12%] w-14 h-14 bg-secondary rounded-full shadow-lg"
        />
        <motion.div 
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute bottom-40 left-[6%] w-10 h-10 bg-accent rounded-2xl shadow-lg rotate-12"
        />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 bg-primary/90 backdrop-blur-lg border-b border-white/20 px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-6xl mx-auto">
          {/* Top row: nav + title + desktop actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1 min-w-0">
              <img src={tolkLogo.url} alt="ТОЛКЪ логотип" className="h-[51px] w-[51px] sm:h-[63px] sm:w-[63px] object-contain shrink-0" />
              <span className="text-2xl sm:text-3xl font-normal text-white font-some-time-later tracking-[0.05em]">ТОЛКЪ</span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 h-8 rounded-full border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors px-3 ml-1 max-w-[180px]"
                    aria-label="Языки"
                  >
                    {activeGroupDisplay.flagUrl ? (
                      <span className="w-5 h-3.5 rounded-sm overflow-hidden shrink-0 flex items-center justify-center bg-white/20">
                        <img
                          src={activeGroupDisplay.flagUrl}
                          alt=""
                          aria-hidden
                          className="w-full h-full object-cover"
                          style={activeGroup?.profileId && profilesById[activeGroup.profileId]?.language_code === "crh" ? { objectPosition: "15% 15%" } : undefined}
                        />
                      </span>
                    ) : (
                      <Globe className="w-4 h-4 shrink-0" />
                    )}
                    <span className="text-sm font-medium truncate">{activeGroupDisplay.name}</span>
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="bg-white text-foreground min-w-[220px]">
                  {languageGroups.map((group) => {
                    const { name, flagUrl, moduleCount } = getGroupDisplay(group);
                    const isActive = group.key === activeKey;
                    return (
                      <DropdownMenuItem
                        key={group.key}
                        onClick={() => setActiveCourseId(group.courses[0].id)}
                        className={cn("cursor-pointer", isActive && "bg-primary/10 text-primary")}
                      >
                        <span className="w-5 h-3.5 rounded-sm overflow-hidden flex items-center justify-center bg-muted shrink-0">
                          {flagUrl ? (
                            <img
                              src={flagUrl}
                              alt=""
                              aria-hidden
                              className="w-full h-full object-cover"
                              style={group.profileId && profilesById[group.profileId]?.language_code === "crh" ? { objectPosition: "15% 15%" } : undefined}
                            />
                          ) : (
                            <Globe className="w-3 h-3" />
                          )}
                        </span>
                        <span className="flex-1 truncate">{name}</span>
                        <span className="ml-2 text-xs text-muted-foreground">{moduleCount}</span>
                        {isActive && <Check className="w-4 h-4 ml-2 shrink-0" />}
                      </DropdownMenuItem>
                    );
                  })}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => {
                    setLanguageProfile(null);
                    setLanguageAnalysis(null);
                    setAnalysisData(null);
                    setSelectedWords([]);
                    setPendingText(null);
                    setPendingFile(null);
                    setShowProfileSelector(true);
                  }}>
                    <Plus className="w-4 h-4 mr-2" />
                    Плюс язык
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {user && <MyTeachers userId={user.id} compact />}
            </div>
            <div className="flex-1 min-w-0" />


            {/* Desktop actions */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowMaterialsSearch(true)}
                title="Поиск дополнительных учебных материалов"
                aria-label="Поиск дополнительных учебных материалов"
                className="inline-flex items-center gap-2 h-9 rounded-full border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors px-4"
              >
                <Search className="w-4 h-4" />
                <span className="text-sm font-medium">Найти материалы</span>
              </button>
            </div>

            {/* Mobile: actions inline in header */}
            <div className="flex sm:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowMaterialsSearch(true)}
                title="Поиск дополнительных учебных материалов"
                aria-label="Поиск дополнительных учебных материалов"
                className="inline-flex items-center justify-center h-9 w-9 rounded-full border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 relative z-10">
        {isLoadingCourses ? (
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl overflow-hidden bg-white/10 animate-pulse"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="flex items-center gap-3 p-4">
                  <div className="w-5 h-5 rounded bg-white/15 shrink-0" />
                  <div className="w-12 h-12 rounded-xl bg-white/20 shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="h-5 w-1/3 rounded bg-white/25" />
                    <div className="h-3 w-1/4 rounded bg-white/15" />
                  </div>
                  <div className="hidden sm:block h-9 w-24 rounded-md bg-white/15" />
                  <div className="h-9 w-9 rounded-md bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold mb-2 text-white">Не удалось загрузить папки</h2>
            <p className="text-white/80 mb-6">Проверьте соединение и попробуйте снова</p>
            <Button
              onClick={fetchCourses}
              className="bg-secondary text-foreground font-bold rounded-xl shadow-lg hover:bg-secondary/90 gap-2"
            >
              <RefreshCw className="w-5 h-5" />
              Повторить
            </Button>
          </div>
        ) : courses.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-12"
          >
            <motion.img 
              src={heroesGroup} 
              alt="Герои" 
              className="h-40 mx-auto mb-6 object-contain"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity }}
            />
            <h2 className="text-2xl font-bold mb-2 text-white">Добро пожаловать! 🎉</h2>
            <p className="text-white/80 mb-6">
              Создайте свою первую папку, выбрав язык для изучения
            </p>
            <Button
              onClick={() => setShowProfileSelector(true)}
              className="bg-secondary text-foreground font-bold rounded-xl shadow-lg hover:bg-secondary/90 gap-2"
            >
              <Plus className="w-5 h-5" />
              Создать первую папку
            </Button>
          </motion.div>
        ) : (
          (() => {
            return (
              <>
                {/* Section title */}
                <div className="flex items-center gap-2 mb-4">
                  <GraduationCap className="w-5 h-5 text-white/80" />
                  <h2 className="text-lg font-bold text-white">Мои папки</h2>
                </div>

                {/* Language header + course panels */}
                {activeGroup && (
                  <div className="space-y-4">





                    {/* Course panels (one per course inside the language) — wrapped in DnD context to allow moving modules between courses */}
                    <DragDropContext onDragEnd={handleModuleDragEnd}>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {activeGroup.courses.map((course) => {
                        const isExpanded = expandedCourses.has(course.id);
                        const spineColor = course.cover_color || "#6366f1";

                        if (!isExpanded) {
                          return (
                            <motion.div
                              key={course.id}
                              layout
                              whileHover={{ y: -4, rotate: -0.5 }}
                              transition={{ type: "spring", stiffness: 300, damping: 24 }}
                              role="button"
                              tabIndex={0}
                              aria-expanded={false}
                              aria-label={`Открыть папку ${course.name}`}
                              onClick={() => toggleCourse(course.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleCourse(course.id);
                                }
                              }}
                              className="relative bg-card rounded-[18px] overflow-hidden shadow-[0_6px_20px_-6px_rgba(0,0,0,0.25)] hover:shadow-[0_18px_36px_-10px_rgba(0,0,0,0.35)] cursor-pointer group select-none flex flex-col"
                              style={{
                                backgroundImage: `linear-gradient(135deg, ${spineColor}22, ${spineColor}05)`,
                              }}
                            >
                              {/* Book spine */}
                              <span
                                aria-hidden
                                className="absolute left-0 top-0 bottom-0 w-3 shadow-[inset_-2px_0_4px_rgba(0,0,0,0.25)]"
                                style={{ backgroundColor: spineColor }}
                              />
                              {/* Page edge */}
                              <span
                                aria-hidden
                                className="absolute right-0 top-2 bottom-2 w-[3px] bg-white/70 rounded-l-sm shadow-[inset_1px_0_2px_rgba(0,0,0,0.15)]"
                              />

                              {/* Course menu */}
                              <div className="absolute top-2 right-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="secondary"
                                      size="icon"
                                      className="h-7 w-7 bg-white/90 hover:bg-white shadow-sm"
                                      aria-label="Действия с папкой"
                                    >
                                      <MoreVertical className="w-3.5 h-3.5" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onSelect={() => openEditCourse(course)}>
                                      <Edit className="w-4 h-4 mr-2" />
                                      Редактировать
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => deleteCourse(course.id)}
                                      className="text-destructive"
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Удалить
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>

                              {/* Book content */}
                              <div className="flex-1 flex flex-col items-center justify-center text-center pl-6 pr-4 py-8 min-h-[220px]">
                                <BookOpen
                                  className="w-10 h-10 mb-3 opacity-80"
                                  style={{ color: spineColor }}
                                />
                                <h3 className="font-extrabold text-card-foreground text-lg leading-tight line-clamp-3 mb-2">
                                  {course.name}
                                </h3>
                                {course.description && (
                                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                                    {course.description}
                                  </p>
                                )}
                              </div>

                              <div className="px-5 pb-3 pl-7 text-[11px] font-semibold text-muted-foreground flex items-center justify-between">
                                <span>{course.module_count || 0} модулей</span>
                                <span className="text-muted-foreground/40">·</span>
                                <span>{course.total_words || 0} слов</span>
                              </div>
                            </motion.div>
                          );
                        }

                        return (
                        <motion.div
                          key={course.id}
                          layout
                          className="col-span-full rounded-[28px] bg-white/10 backdrop-blur-sm border border-white/15 px-4 sm:px-5 pt-5 pb-6"
                        >
                          {/* Course header */}
                          <div
                            className="flex items-start justify-between gap-3 mb-4 cursor-pointer select-none"
                            onClick={() => toggleCourse(course.id)}
                          >

                            <div className="min-w-0 flex items-center gap-3">
                              <span
                                className="w-3 h-10 rounded-full shrink-0"
                                style={{ backgroundColor: spineColor }}
                              />
                              <div className="min-w-0">
                                <h3 className="text-lg sm:text-xl font-bold text-white truncate">
                                  {course.name}
                                </h3>
                                <p className="text-xs text-white/70 mt-0.5">
                                  {course.module_count || 0} модулей · {course.total_words || 0} слов
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <Button
                                onClick={() => startNewModuleInCourse(course.id)}
                                className="bg-orange-400 text-white hover:bg-orange-500 rounded-full h-9 px-3 gap-1.5 font-semibold shadow-md"
                              >
                                <Plus className="w-4 h-4" />
                                Модуль
                              </Button>

                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-9 w-9 text-white/80 hover:bg-white/10 hover:text-white"
                                    aria-label="Действия с папкой"
                                  >
                                    <MoreVertical className="w-5 h-5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onSelect={() => openEditCourse(course)}>
                                    <Edit className="w-4 h-4 mr-2" />
                                    Редактировать
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onSelect={() => deleteCourse(course.id)}
                                    className="text-destructive"
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Удалить
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={(e) => { e.stopPropagation(); toggleCourse(course.id); }}
                                className="h-9 w-9 text-white/80 hover:bg-white/10 hover:text-white"
                                aria-label="Свернуть папку"
                              >
                                <ChevronDown className="w-5 h-5 transition-transform" />
                              </Button>
                            </div>

                          </div>

                          {/* Modules grid: students get an inline expandable view;
                              teachers keep the drag-and-drop editing grid. */}
                          {isStudent ? (
                            <StudentModulesView
                              modules={(course.modules || []).map((m) => ({
                                id: m.id,
                                title: m.title,
                                description: m.description,
                                difficulty: m.difficulty,
                                cover_image_url: m.cover_image_url,
                                target_language: m.target_language,
                                word_count: m.word_count,
                                lesson_count: m.lesson_count,
                                course_id: m.course_id,
                              }))}
                              completedModuleIds={completedModuleIds}
                              languageProfileId={course.language_profile_id}
                            />
                          ) : (
                          <Droppable droppableId={course.id} type="MODULE" direction="horizontal">


                            {(dropProvided, dropSnapshot) => (
                              <div
                                ref={dropProvided.innerRef}
                                {...dropProvided.droppableProps}
                                className={cn(
                                  "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 min-h-[120px] rounded-2xl p-2 -m-2 transition-colors",
                                  dropSnapshot.isDraggingOver && "bg-white/15 ring-2 ring-white/40 ring-offset-2 ring-offset-transparent",
                                )}
                              >
                                {(!course.modules || course.modules.length === 0) ? (
                                  <div className="col-span-full text-center py-10">
                                    <BookOpen className="w-12 h-12 text-white/40 mx-auto mb-3" />
                                    <p className="text-white/70 mb-4">
                                      Перетащите модуль сюда или добавьте новый
                                    </p>
                                    <Button
                                      onClick={() => startNewModuleInCourse(course.id)}
                                      className="bg-white text-blue-900 hover:bg-white/90 rounded-full gap-2 shadow-md"
                                    >
                                      <Plus className="w-4 h-4" />
                                      Добавить первый модуль
                                    </Button>
                                  </div>
                                ) : (
                                  course.modules.map((module, index) => (
                                    <Draggable key={module.id} draggableId={module.id} index={index}>
                                      {(dragProvided, dragSnapshot) => (
                                        <div
                                          ref={dragProvided.innerRef}
                                          {...dragProvided.draggableProps}
                                          {...dragProvided.dragHandleProps}
                                          style={dragProvided.draggableProps.style}
                                          className={cn(
                                            "bg-card rounded-[18px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:shadow-[0_12px_28px_-8px_hsl(var(--primary)/0.35)] hover:ring-2 hover:ring-primary/40 transition-shadow cursor-grab active:cursor-grabbing relative group",
                                            dragSnapshot.isDragging && "shadow-2xl ring-2 ring-primary/60 rotate-1",
                                          )}
                                          onClick={() => {
                                            if (!dragSnapshot.isDragging) navigate(`/course/${module.id}`);
                                          }}
                                        >
                                          {/* Cover (square) */}
                                          <div className="relative aspect-square overflow-hidden rounded-[14px] mx-2 mt-2 ring-2 ring-white bg-gradient-to-br from-primary/10 to-accent/10 shadow-sm">
                                            {(regeneratingModuleId === module.id || uploadingModuleId === module.id) ? (
                                              <div className="w-full h-full flex items-center justify-center">
                                                <Loader2 className="w-7 h-7 text-primary/50 animate-spin" />
                                              </div>
                                            ) : module.cover_image_url ? (
                                              <img
                                                src={module.cover_image_url}
                                                alt={module.title}
                                                className="w-full h-full object-cover"
                                                loading="lazy"
                                                decoding="async"
                                              />
                                            ) : (
                                              <div className="w-full h-full flex items-center justify-center">
                                                <BookOpen className="w-8 h-8 text-primary/40" />
                                              </div>
                                            )}

                                            {/* Completed assignment check */}
                                            {completedModuleIds.has(module.id) && (
                                              <div
                                                className="absolute top-2 left-2 bg-green-500 text-white rounded-full p-1 shadow-md ring-2 ring-white"
                                                title="Задание выполнено"
                                              >
                                                <CheckCircle2 className="w-4 h-4" />
                                              </div>
                                            )}

                                            {/* Module actions */}
                                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                              <DropdownMenu>
                                                <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                                                  <Button variant="secondary" size="icon" className="h-7 w-7 bg-white/90 hover:bg-white shadow-sm">
                                                    <MoreVertical className="w-3.5 h-3.5" />
                                                  </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" onClick={e => e.stopPropagation()}>
                                                  <DropdownMenuItem
                                                    onSelect={(e) => {
                                                      e.preventDefault();
                                                      openEditModule(module, course.id);
                                                    }}
                                                  >
                                                    <Edit className="w-4 h-4 mr-2" />
                                                    Редактировать
                                                  </DropdownMenuItem>

                                                  <DropdownMenuItem
                                                    onSelect={(e) => {
                                                      e.preventDefault();
                                                      setPublishModule(module);
                                                    }}
                                                  >
                                                    <Rss className="w-4 h-4 mr-2" />
                                                    Опубликовать в Ленту
                                                  </DropdownMenuItem>

                                                  <DropdownMenuItem
                                                    onSelect={(e) => {
                                                      e.preventDefault();
                                                      setDeleteConfirm({ moduleId: module.id, courseId: course.id, title: module.title });
                                                    }}
                                                    className="text-destructive"
                                                  >
                                                    <Trash2 className="w-4 h-4 mr-2" />
                                                    Удалить
                                                  </DropdownMenuItem>
                                                </DropdownMenuContent>
                                              </DropdownMenu>
                                            </div>
                                          </div>

                                          {/* Body */}
                                          <div className="p-3 pb-8 relative">
                                            <h4 className="font-semibold text-card-foreground text-base mb-2 line-clamp-2">
                                              {module.title}
                                            </h4>

                                            {/* Bottom stats row */}
                                            <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between">
                                              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                                <span>{module.word_count || 0} слов</span>
                                                <span className="text-muted-foreground/40">·</span>
                                                <span>{module.lesson_count || 0} уроков</span>
                                              </div>

                                              {/* Difficulty badge */}
                                              <span
                                                className={cn(
                                                  "px-2 py-0.5 rounded-md text-[10px] font-bold border-0 shadow-sm",
                                                  (module.difficulty === "A0" || module.difficulty === "A1" || module.difficulty === "A2") && "bg-green-500 text-white",
                                                  module.difficulty === "B1" && "bg-yellow-400 text-yellow-950",
                                                  module.difficulty === "B2" && "bg-orange-500 text-white",
                                                  (module.difficulty === "C1" || module.difficulty === "C2") && "bg-red-500 text-white",
                                                  !module.difficulty && "bg-green-500 text-white",
                                                )}
                                              >
                                                {module.difficulty || "A1"}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </Draggable>
                                  ))
                                )}
                                {dropProvided.placeholder}
                              </div>
                            )}
                          </Droppable>
                          )}



                        </motion.div>
                        );
                      })}

                      {/* Create folder tile */}
                      <motion.button
                        layout
                        type="button"
                        onClick={() => {
                          const currentLangId = activeGroup?.profileId || courses.find(c => c.id === activeCourseId)?.language_profile_id || null;
                          if (currentLangId) {
                            setEditingCourse(null);
                            setNewCourseName("");
                            setNewCourseDescription("");
                            setNewCourseColor(courseColors[0]);
                            setCreatingCourseLanguageId(currentLangId);
                            setShowCreateCourse(true);
                          } else {
                            setShowProfileSelector(true);
                          }
                        }}
                        whileHover={{ y: -4 }}
                        transition={{ type: "spring", stiffness: 300, damping: 24 }}
                        className="rounded-[18px] border-2 border-dashed border-white/40 bg-white/5 hover:bg-white/10 hover:border-white/70 transition-colors min-h-[220px] flex flex-col items-center justify-center gap-3 text-white"
                        aria-label="Создать папку"
                      >
                        <span className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center">
                          <Plus className="w-6 h-6" />
                        </span>
                        <span className="font-bold text-base">Папка</span>
                      </motion.button>
                      </div>

                    </DragDropContext>


                  </div>
                )}
              </>
            );
          })()
        )}
      </main>


      {/* Hidden file input for module cover upload */}
      <input
        ref={moduleFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (targetModuleId) {
            // Find which course this module belongs to
            const courseWithModule = courses.find(c => c.modules?.some(m => m.id === targetModuleId));
            if (courseWithModule) {
              handleModuleCoverUpload(e, targetModuleId, courseWithModule.id);
            }
          }
        }}
      />

      {/* AI Analyzer Dialog */}
      <Dialog open={showAnalyzer} onOpenChange={setShowAnalyzer}>
        <DialogContent className="sm:max-w-3xl w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] p-0 gap-0 border-0 sm:border overflow-hidden rounded-none sm:rounded-xl flex flex-col">
          <DialogHeader className="shrink-0 px-5 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 bg-gradient-to-br from-primary via-primary to-primary/80 text-primary-foreground space-y-0 relative overflow-hidden">
            <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.4) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.2) 0%, transparent 50%)" }} />
            <DialogTitle className="relative flex items-center gap-3 text-primary-foreground">
              <motion.div
                className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-sm shadow-lg shrink-0"
                animate={{ rotate: [0, -8, 8, -6, 6, 0], scale: [1, 1.08, 1] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              >
                <Sparkles className="w-6 h-6 text-white" />
              </motion.div>
              <div className="flex-1 min-w-0 text-left">
                <span className="text-lg sm:text-xl font-extrabold leading-tight block truncate">
                  ТОЛКЪ готов сделать курс для тебя
                </span>
                <span className="text-xs sm:text-sm font-normal text-white/80 mt-0.5 block truncate">
                  Вставь текст или загрузи файл — дальше магия ✨
                </span>
              </div>
            </DialogTitle>
          </DialogHeader>

          <div className="relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-7 sm:py-6 pb-[env(safe-area-inset-bottom)]">

          {!analysisData ? (
            isAnalyzing ? (
              <MagicAnalyzingLoader />
            ) : (
            <>
              <Tabs defaultValue="text" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-4">
                  <TabsTrigger value="text" className="gap-2">
                    <Type className="w-4 h-4" />
                    Текст / Слова
                  </TabsTrigger>
                  <TabsTrigger value="file" className="gap-2">
                    <FileText className="w-4 h-4" />
                    Файл
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="text">
                  <TextInput 
                    onSubmit={handleTextSubmit} 
                    onDirectWords={handleDirectWords}
                    isLoading={isAnalyzing} 
                    sourceLanguage={languageProfile?.language_name}
                    sourceLanguageCode={languageProfile?.language_code}
                  />
                </TabsContent>

                <TabsContent value="file">
                  <FileUpload
                    onFileContent={handleFileContent}
                    onFileUpload={handleFileUpload}
                    onMultipleFilesUpload={handleMultipleFilesUpload}
                    isLoading={isAnalyzing}
                    supportOCR={true}
                    multiple={true}
                  />
                </TabsContent>
              </Tabs>

              {(pendingText || pendingFile || (pendingFiles && pendingFiles.length > 0)) && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 space-y-4"
                >
                  <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg">
                    <p className="text-sm text-green-700 dark:text-green-300">
                      ✅ {pendingText 
                        ? `Текст готов к анализу (${pendingText.length} символов)` 
                        : pendingFiles && pendingFiles.length > 0
                          ? `Загружено файлов: ${pendingFiles.length} (${pendingFiles.map(f => f.name).join(', ')})`
                          : `Файл загружен: ${pendingFile?.name}`}
                    </p>
                  </div>

                  <AnalysisPreferences
                    preferences={analysisPreferences}
                    onChange={setAnalysisPreferences}
                  />

                  <Button
                    onClick={startAnalysis}
                    className="w-full bg-primary text-white font-bold"
                    size="lg"
                  >
                    🚀 Начать анализ
                  </Button>
                </motion.div>
              )}
            </>
            )
          ) : (
            <AnalysisResult
              data={analysisData}
              selectedWords={selectedWords}
              onToggleWord={toggleWordSelection}
              onSelectAll={() => setSelectedWords(analysisData.words.map(w => w.word))}
              onDeselectAll={() => setSelectedWords([])}
              onAddToCourse={() => handleAddToModule(false)}
              onCreateMiniCourse={() => handleAddToModule(true)}
            />
          )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Module Dialog */}
      <Dialog open={showCreateModule} onOpenChange={setShowCreateModule}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:max-w-lg max-h-[92dvh] p-0 gap-0 flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0 px-6 pt-6 pb-4 border-b">
            <DialogTitle>Создать новый модуль</DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div className="space-y-2">
              <Label>Папка</Label>
              <Select
                value={selectedCourseId || ""}
                onValueChange={setSelectedCourseId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Выберите папку" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map(course => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Название модуля</Label>
              <Input
                id="title"
                value={newModuleTitle}
                onChange={(e) => setNewModuleTitle(e.target.value)}
                placeholder={analysisData?.topic || "Мой модуль"}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Описание (опционально)</Label>
              <Textarea
                id="description"
                value={newModuleDescription}
                onChange={(e) => setNewModuleDescription(e.target.value)}
                placeholder="Опишите модуль..."
                className="resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="difficulty">Уровень сложности</Label>
              <Select
                value={newModuleDifficulty}
                onValueChange={setNewModuleDifficulty}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A0">A0 - С полного нуля</SelectItem>
                  <SelectItem value="A1">A1 - Начальный</SelectItem>
                  <SelectItem value="A2">A2 - Элементарный</SelectItem>
                  <SelectItem value="B1">B1 - Средний</SelectItem>
                  <SelectItem value="B2">B2 - Выше среднего</SelectItem>
                  <SelectItem value="C1">C1 - Продвинутый</SelectItem>
                  <SelectItem value="C2">C2 - Профессиональный</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="age-group">Возрастная аудитория</Label>
              <Select value={newModuleAgeGroup} onValueChange={setNewModuleAgeGroup}>
                <SelectTrigger id="age-group">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Не указана</SelectItem>
                  {AGE_GROUPS.map((a) => (
                    <SelectItem key={a.code} value={a.code}>{a.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <WorkFormatPicker
              value={newModuleWorkFormat}
              onChange={setNewModuleWorkFormat}
            />

            <ModuleTopicsPicker
              value={newModuleTopics}
              onChange={setNewModuleTopics}
            />
          </div>

          <div className="shrink-0 flex gap-3 px-6 py-4 border-t bg-background pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              variant="outline"
              onClick={() => setShowCreateModule(false)}
              className="flex-1"
            >
              Отмена
            </Button>
            <Button
              onClick={createModule}
              disabled={isCreating}
              className="flex-1 bg-primary text-white font-bold"
            >
              {isCreating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Создать"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>


      {/* Edit Module Dialog */}
      <Dialog open={!!editingModule} onOpenChange={(open) => {
        if (!open) {
          setEditingModule(null);
          setEditModuleTitle("");
          setEditModuleDescription("");
          setEditModuleDifficulty("A1");
          setEditModuleTopics([]);
        }
      }}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-lg max-h-[92vh] p-0 gap-0 flex flex-col overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="text-xl">Редактировать модуль</DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div className="space-y-2">
              <Label>Обложка модуля</Label>
              <div className="relative aspect-square w-full max-w-[220px] mx-auto overflow-hidden rounded-xl bg-gradient-to-br from-primary/20 via-secondary/10 to-accent/20 border">
                {editingModule?.cover_image_url ? (
                  <img
                    src={editingModule.cover_image_url}
                    alt={editingModule.title}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <BookOpen className="w-10 h-10 text-primary/50" />
                  </div>
                )}
                {editingModule && (regeneratingModuleId === editingModule.id || uploadingModuleId === editingModule.id) && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  </div>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => editingModule && triggerModuleFileUpload(editingModule.id)}
                  disabled={!editingModule || regeneratingModuleId === editingModule?.id || uploadingModuleId === editingModule?.id}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Загрузить изображение
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => editingModule && editingModuleCourseId && regenerateModuleCover(editingModule, editingModuleCourseId)}
                  disabled={!editingModule || regeneratingModuleId === editingModule?.id || uploadingModuleId === editingModule?.id}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Сгенерировать обложку
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-module-title">Название модуля</Label>
              <Input
                id="edit-module-title"
                value={editModuleTitle}
                onChange={(e) => setEditModuleTitle(e.target.value)}
                placeholder="Название модуля"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-module-description">Описание (опционально)</Label>
              <Textarea
                id="edit-module-description"
                value={editModuleDescription}
                onChange={(e) => setEditModuleDescription(e.target.value)}
                placeholder="Опишите модуль..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-module-difficulty">Уровень сложности</Label>
              <Select
                value={editModuleDifficulty}
                onValueChange={setEditModuleDifficulty}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A0">A0 - С полного нуля</SelectItem>
                  <SelectItem value="A1">A1 - Начальный</SelectItem>
                  <SelectItem value="A2">A2 - Элементарный</SelectItem>
                  <SelectItem value="B1">B1 - Средний</SelectItem>
                  <SelectItem value="B2">B2 - Выше среднего</SelectItem>
                  <SelectItem value="C1">C1 - Продвинутый</SelectItem>
                  <SelectItem value="C2">C2 - Профессиональный</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-module-age-group">Возрастная аудитория</Label>
              <Select value={editModuleAgeGroup} onValueChange={setEditModuleAgeGroup}>
                <SelectTrigger id="edit-module-age-group">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Не указана</SelectItem>
                  {AGE_GROUPS.map((a) => (
                    <SelectItem key={a.code} value={a.code}>{a.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <WorkFormatPicker
              value={editModuleWorkFormat}
              onChange={setEditModuleWorkFormat}
            />

            <ModuleTopicsPicker
              value={editModuleTopics}
              onChange={setEditModuleTopics}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 px-6 py-4 border-t bg-background shrink-0">
            <Button
              variant="outline"
              onClick={() => {
                setEditingModule(null);
                setEditModuleTitle("");
                setEditModuleDescription("");
                setEditModuleDifficulty("A1");
                setEditModuleTopics([]);
              }}
              className="flex-1"
            >
              Отмена
            </Button>
            <Button
              onClick={updateModule}
              disabled={isCreating}
              className="flex-1 bg-primary text-white font-bold"
            >
              {isCreating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Сохранить"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>


      {/* Edit Course Dialog */}
      <Dialog open={showCreateCourse || !!editingCourse} onOpenChange={(open) => {
        if (!open) {
          setShowCreateCourse(false);
          setEditingCourse(null);
        }
      }}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:max-w-lg max-h-[92dvh] p-0 gap-0 flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0 px-6 pt-6 pb-4 border-b">
            <DialogTitle>
              {editingCourse ? "Редактировать папку" : "Создать папку"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div className="space-y-2">
              <Label>Название</Label>
              <Input
                value={newCourseName}
                onChange={(e) => setNewCourseName(e.target.value)}
                placeholder="Татарский язык"
              />
            </div>

            <div className="space-y-2">
              <Label>Описание (опционально)</Label>
              <Textarea
                value={newCourseDescription}
                onChange={(e) => setNewCourseDescription(e.target.value)}
                placeholder="Опишите папку..."
                className="resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label>Цвет</Label>
              <div className="flex gap-2 flex-wrap">
                {courseColors.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewCourseColor(color)}
                    className={cn(
                      "w-8 h-8 rounded-lg transition-transform",
                      newCourseColor === color && "ring-2 ring-offset-2 ring-primary scale-110"
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="shrink-0 flex gap-3 px-6 py-4 border-t bg-background pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateCourse(false);
                setEditingCourse(null);
              }}
              className="flex-1"
            >
              Отмена
            </Button>
            <Button
              onClick={updateCourse}
              className="flex-1 bg-primary text-white"
            >
              Сохранить
            </Button>
          </div>
        </DialogContent>
      </Dialog>


      {/* Language Profile Selector Dialog */}
      <Dialog open={showProfileSelector} onOpenChange={setShowProfileSelector}>
        <DialogContent className="sm:max-w-2xl w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] p-0 gap-0 border-0 sm:border overflow-hidden rounded-none sm:rounded-xl flex flex-col">
          <LanguageProfileSelector
            onSelectExisting={handleSelectExistingProfile}
            onCreateNew={handleCreateNewProfile}
            onCreateDialect={handleCreateDialect}
            onCancel={() => {
              setShowProfileSelector(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Language Detection Test Dialog */}
      <Dialog open={showLanguageTest} onOpenChange={(open) => {
        setShowLanguageTest(open);
        if (!open) {
          setLockedLanguage(null);
          setShowProfileSelector(true);
        }
      }}>
        <DialogContent className="sm:max-w-2xl w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] p-0 gap-0 border-0 sm:border overflow-hidden rounded-none sm:rounded-xl flex flex-col">
          <DialogHeader className="sr-only">
            <DialogTitle>Создание языкового профиля</DialogTitle>
          </DialogHeader>
          {showLanguageTest && (
            <LanguageDetectionTest
              text={pendingText || undefined}
              lockedLanguage={lockedLanguage || undefined}
              onComplete={(profile, analysis) => {
                setLockedLanguage(null);
                handleLanguageProfileComplete(profile, analysis);
              }}
              onCancel={() => {
                setShowLanguageTest(false);
                setLockedLanguage(null);
                setShowProfileSelector(true);
              }}
            />
          )}
        </DialogContent>
      </Dialog>


      {/* Materials Search Dialog */}
      <MaterialsSearch
        open={showMaterialsSearch}
        onOpenChange={setShowMaterialsSearch}
        defaultLanguage={languageProfile?.language_name || ""}
        defaultLevel="A1"
        courses={courses}
      />
      {/* Delete Module Confirmation */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить модуль?</AlertDialogTitle>
            <AlertDialogDescription>
              Модуль «{deleteConfirm?.title}» и все его слова, уроки и упражнения будут удалены безвозвратно.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteConfirm) {
                  deleteModule(deleteConfirm.moduleId, deleteConfirm.courseId);
                  setDeleteConfirm(null);
                }
              }}
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Publish to Feed */}
      {publishModule && (
        <PublishToFeedDialog
          open={!!publishModule}
          onOpenChange={(v) => !v && setPublishModule(null)}
          contentType="module"
          contentId={publishModule.id}
          defaultTitle={publishModule.title}
          defaultDescription={publishModule.description || ""}
          targetLanguage={publishModule.target_language || null}
          coverImageUrl={publishModule.cover_image_url || null}
        />
      )}

      {/* Delete Language Confirmation */}
      <AlertDialog open={!!deleteLanguageConfirm} onOpenChange={(open) => !open && setDeleteLanguageConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Уверены что хотите удалить этот язык из папок?</AlertDialogTitle>
            <AlertDialogDescription>
              Язык «{deleteLanguageConfirm?.name}» и все его курсы ({deleteLanguageConfirm?.courseIds.length || 0}) будут удалены безвозвратно. Модули останутся, но будут отвязаны от курсов.

            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteLanguageConfirm) {
                  deleteLanguage(deleteLanguageConfirm.profileId, deleteLanguageConfirm.courseIds);
                  setDeleteLanguageConfirm(null);
                }
              }}
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
