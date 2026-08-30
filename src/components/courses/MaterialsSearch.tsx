import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Loader2, ExternalLink, BookOpen, Headphones, Video, Filter, Plus, Check, FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { t } from "@/lib/i18n";
import { getLanguageDisplayName, getLanguageEnglishName } from "@/lib/languageNames";
import { getPlatformLanguage } from "@/lib/platformLanguage";
import type { CachedCourse } from "@/contexts/CoursesCacheContext";

interface MaterialResult {
  title: string;
  description: string;
  url: string;
  type: "text" | "audio" | "video";
  source: string;
  level?: string;
  language?: string;
}

interface ModuleOption {
  id: string;
  title: string;
  target_language: string;
  course_name: string;
}

interface MaterialsSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLanguage?: string;
  defaultLevel?: string;
  courses?: CachedCourse[];
}

const typeIcons = {
  text: BookOpen,
  audio: Headphones,
  video: Video,
};

const getTypeLabel = (type: "text" | "audio" | "video"): string => {
  const map = { text: "text" as const, audio: "audio" as const, video: "video" as const };
  return t(map[type]);
};

const typeColors = {
  text: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  audio: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  video: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
};

const OTHER_LANG_VALUE = "__other__";

export function MaterialsSearch({ open, onOpenChange, defaultLanguage = "", defaultLevel = "A1", courses = [] }: MaterialsSearchProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const platformLang = getPlatformLanguage();

  // languageCode = ISO/short code from user's modules; customLanguage = user-typed name
  const [languageCode, setLanguageCode] = useState<string>("");
  const [customLanguage, setCustomLanguage] = useState<string>("");
  const [level, setLevel] = useState(defaultLevel);
  const [interests, setInterests] = useState("");
  const [contentType, setContentType] = useState<"all" | "stories" | "audio" | "video">("all");
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<MaterialResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [filterType, setFilterType] = useState<"all" | "text" | "audio" | "video">("all");
  const [selectedModuleId, setSelectedModuleId] = useState<string>("");
  const [savingUrl, setSavingUrl] = useState<string | null>(null);
  const [savedUrls, setSavedUrls] = useState<Set<string>>(new Set());
  

  // Effective language: code -> display name; or custom typed name
  const isOther = languageCode === OTHER_LANG_VALUE;
  const effectiveLanguageDisplay = isOther
    ? customLanguage.trim()
    : languageCode
    ? getLanguageDisplayName(languageCode, platformLang)
    : "";
  // For backend search (English) — preserve quality of search queries
  const effectiveLanguageForSearch = isOther
    ? customLanguage.trim()
    : languageCode
    ? getLanguageEnglishName(languageCode)
    : "";

  // Build module options from cached courses
  const allModules = useMemo<ModuleOption[]>(() => {
    const list: ModuleOption[] = [];
    for (const c of courses) {
      for (const m of c.modules || []) {
        list.push({
          id: m.id,
          title: m.title,
          target_language: m.target_language,
          course_name: c.name,
        });
      }
    }
    return list;
  }, [courses]);

  // Available languages from user's modules (codes)
  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    for (const m of allModules) {
      if (m.target_language && m.target_language !== "unknown") {
        set.add(m.target_language);
      }
    }
    return Array.from(set).sort();
  }, [allModules]);

  // Modules matching the selected language (by code or by name match for custom)
  const modulesForLanguage = useMemo(() => {
    if (isOther) {
      const q = customLanguage.trim().toLowerCase();
      if (!q) return [];
      return allModules.filter((m) => {
        const code = (m.target_language || "").toLowerCase();
        const name = getLanguageDisplayName(m.target_language, platformLang).toLowerCase();
        const en = getLanguageEnglishName(m.target_language).toLowerCase();
        return code === q || name === q || en === q || name.includes(q) || en.includes(q);
      });
    }
    if (!languageCode) return allModules;
    return allModules.filter((m) => m.target_language === languageCode);
  }, [allModules, languageCode, customLanguage, isOther, platformLang]);

  // Reset top-level selected module if it falls out of filter
  useEffect(() => {
    if (selectedModuleId && !modulesForLanguage.some((m) => m.id === selectedModuleId)) {
      setSelectedModuleId("");
    }
  }, [modulesForLanguage, selectedModuleId]);

  // Sync default language when dialog opens
  useEffect(() => {
    if (open) {
      if (defaultLanguage && availableLanguages.includes(defaultLanguage)) {
        setLanguageCode(defaultLanguage);
        setCustomLanguage("");
      } else if (defaultLanguage) {
        setLanguageCode(OTHER_LANG_VALUE);
        setCustomLanguage(defaultLanguage);
      }
      setSavedUrls(new Set());
      
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultLanguage]);

  const handleSearch = async () => {
    const lang = effectiveLanguageForSearch;
    if (!lang) {
      toast({
        title: t("specifyLanguage"),
        description: t("enterLanguageForSearch"),
        variant: "destructive",
      });
      return;
    }

    setIsSearching(true);
    setHasSearched(true);
    setResults([]);

    try {
      const { data, error } = await supabase.functions.invoke("search-materials", {
        body: { language: lang, level, interests, contentType },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setResults(data.materials || []);

      if ((data.materials || []).length === 0) {
        toast({
          title: t("nothingFound"),
          description: t("tryDifferentParams"),
        });
      } else {
        toast({
          title: t("foundMaterials", { n: data.materials.length }),
          description: t("forLanguage", { lang: effectiveLanguageDisplay, level }),
        });
      }
    } catch (error) {
      console.error("Search error:", error);
      toast({
        title: t("searchError"),
        description: error instanceof Error ? error.message : t("tryLater"),
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const addMaterialToModule = async (material: MaterialResult, moduleId: string) => {
    if (!user || !moduleId) return;
    setSavingUrl(material.url);
    try {
      const { error } = await supabase.from("module_materials").insert({
        module_id: moduleId,
        owner_id: user.id,
        material_type: "link",
        title: material.title,
        content: material.url,
        order_index: 0,
      });
      if (error) throw error;
      setSavedUrls((prev) => new Set(prev).add(material.url));
      toast({ title: t("addedToModule") });
    } catch (e: any) {
      toast({ title: t("searchError"), description: e.message, variant: "destructive" });
    } finally {
      setSavingUrl(null);
    }
  };

  const filteredResults = filterType === "all"
    ? results
    : results.filter(r => r.type === filterType);

  const typeCounts = {
    all: results.length,
    text: results.filter(r => r.type === "text").length,
    audio: results.filter(r => r.type === "audio").length,
    video: results.filter(r => r.type === "video").length,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span className="text-2xl">🔍</span>
            <span>{t("searchMaterials")}</span>
          </DialogTitle>
        </DialogHeader>

        {/* Search Form */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("languageLabel")}</Label>
              <Select
                value={languageCode}
                onValueChange={(v) => {
                  setLanguageCode(v);
                  if (v !== OTHER_LANG_VALUE) setCustomLanguage("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t("selectLanguage")} />
                </SelectTrigger>
                <SelectContent>
                  {availableLanguages.map((code) => (
                    <SelectItem key={code} value={code}>
                      {getLanguageDisplayName(code, platformLang)}
                    </SelectItem>
                  ))}
                  <SelectItem value={OTHER_LANG_VALUE}>{t("otherLanguage")}</SelectItem>
                </SelectContent>
              </Select>
              {isOther && (
                <Input
                  value={customLanguage}
                  onChange={(e) => setCustomLanguage(e.target.value)}
                  placeholder={t("enterLanguageName")}
                  autoFocus
                />
              )}
            </div>
            <div className="space-y-2">
              <Label>{t("levelSelectLabel")}</Label>
              <Select value={level} onValueChange={setLevel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A1">{t("levelA1")}</SelectItem>
                  <SelectItem value="A2">{t("levelA2")}</SelectItem>
                  <SelectItem value="B1">{t("levelB1")}</SelectItem>
                  <SelectItem value="B2">{t("levelB2")}</SelectItem>
                  <SelectItem value="C1">{t("levelC1")}</SelectItem>
                  <SelectItem value="C2">{t("levelC2")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("interests")}</Label>
              <Input
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                placeholder="..."
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" />
                {t("moduleOptional")}
              </Label>
              <Select
                value={selectedModuleId || "__none__"}
                onValueChange={(v) => setSelectedModuleId(v === "__none__" ? "" : v)}
                disabled={modulesForLanguage.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder={modulesForLanguage.length ? t("selectModule") : t("noModulesForLanguage")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">—</SelectItem>
                  {modulesForLanguage.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.course_name} → {m.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t("contentType")}</Label>
            <Select value={contentType} onValueChange={(v) => setContentType(v as any)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allFormats")}</SelectItem>
                <SelectItem value="stories">{t("textsAndStories")}</SelectItem>
                <SelectItem value="audio">{t("audio")}</SelectItem>
                <SelectItem value="video">{t("video")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={handleSearch}
            disabled={isSearching}
            className="w-full bg-primary text-white font-bold"
            size="lg"
          >
            {isSearching ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                {t("searching")}
              </>
            ) : (
              <>
                <Search className="w-5 h-5 mr-2" />
                {t("findMaterials")}
              </>
            )}
          </Button>
        </div>

        {/* Results */}
        {hasSearched && !isSearching && (
          <div className="mt-6 space-y-4">
            {results.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(["all", "text", "audio", "video"] as const).map((ft) => (
                  <Button
                    key={ft}
                    variant={filterType === ft ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterType(ft)}
                    className="gap-1.5"
                  >
                    {ft === "all" ? <Filter className="w-3.5 h-3.5" /> : (() => { const Icon = typeIcons[ft]; return <Icon className="w-3.5 h-3.5" />; })()}
                    {ft === "all" ? t("all") : getTypeLabel(ft)}
                    <span className="text-xs opacity-70">({typeCounts[ft]})</span>
                  </Button>
                ))}
              </div>
            )}

            <AnimatePresence mode="popLayout">
              {filteredResults.length === 0 ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-8">
                  <Search className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">
                    {results.length === 0 ? t("noMaterials") : t("noMaterialsOfType")}
                  </p>
                </motion.div>
              ) : (
                <div className="space-y-3">
                  {filteredResults.map((material, index) => {
                    const TypeIcon = typeIcons[material.type];
                    const isSaved = savedUrls.has(material.url);
                    const isSaving = savingUrl === material.url;
                    return (
                      <motion.div
                        key={`${material.url}-${index}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ delay: index * 0.05 }}
                        className="block p-4 bg-card rounded-xl border border-border hover:border-primary/30 hover:shadow-md transition-all group"
                      >
                        <div className="flex items-start gap-3">
                          <div className={`p-2 rounded-lg ${typeColors[material.type]} shrink-0`}>
                            <TypeIcon className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <a href={material.url} target="_blank" rel="noopener noreferrer" className="block">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-semibold text-card-foreground group-hover:text-primary transition-colors line-clamp-1">
                                  {material.title}
                                </h4>
                                <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                              {material.description && (
                                <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                  {material.description}
                                </p>
                              )}
                            </a>
                            <div className="flex items-center gap-2 flex-wrap mt-2">
                              <Badge variant="secondary" className="text-xs">{material.source}</Badge>
                              <Badge variant="outline" className="text-xs">{getTypeLabel(material.type)}</Badge>

                              {/* Add-to-module: if a top-level module is selected, single click adds.
                                  Otherwise, popover with module choices filtered by language. */}
                              {selectedModuleId ? (
                                <Button
                                  size="sm"
                                  variant={isSaved ? "outline" : "default"}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (!isSaved) addMaterialToModule(material, selectedModuleId);
                                  }}
                                  disabled={isSaving || isSaved}
                                  className="ml-auto h-7 text-xs gap-1"
                                >
                                  {isSaving ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : isSaved ? (
                                    <><Check className="w-3 h-3" />{t("added")}</>
                                  ) : (
                                    <><Plus className="w-3 h-3" />{t("addToModule")}</>
                                  )}
                                </Button>
                              ) : (
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant={isSaved ? "outline" : "default"}
                                      disabled={isSaving || isSaved || modulesForLanguage.length === 0}
                                      className="ml-auto h-7 text-xs gap-1"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {isSaving ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : isSaved ? (
                                        <><Check className="w-3 h-3" />{t("added")}</>
                                      ) : (
                                        <><FolderPlus className="w-3 h-3" />{t("addToModule")}</>
                                      )}
                                    </Button>
                                  </PopoverTrigger>
                                  <PopoverContent align="end" className="w-72 p-2">
                                    <div className="text-xs font-medium px-2 py-1.5 text-muted-foreground">
                                      {modulesForLanguage.length ? t("selectModuleToAdd") : t("noModulesForLanguage")}
                                    </div>
                                    <div className="max-h-64 overflow-y-auto">
                                      {modulesForLanguage.map((m) => (
                                        <button
                                          key={m.id}
                                          onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            addMaterialToModule(material, m.id);
                                          }}
                                          className="w-full text-left px-2 py-1.5 rounded-md text-sm hover:bg-accent transition-colors"
                                        >
                                          <div className="font-medium line-clamp-1">{m.title}</div>
                                          <div className="text-xs text-muted-foreground line-clamp-1">{m.course_name}</div>
                                        </button>
                                      ))}
                                    </div>
                                  </PopoverContent>
                                </Popover>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </AnimatePresence>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
