import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Globe, Languages, CheckCircle2, Plus, Loader2,
  ChevronLeft, Search, Sparkles, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { languageProfileService, LanguageProfile } from "@/services/languageProfileService";
import { resolveLanguageLabel, getCanonicalLanguageCode } from "@/lib/languageNames";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import { getPlatformLanguage } from "@/lib/platformLanguage";


const VARIANT_RU: Record<string, string> = {
  "general american": "Американский",
  "british english": "Британский",
  "british english (rp)": "Британский (RP)",
  "rp": "Британский (RP)",
  "australian english": "Австралийский",
  "metropolitan french": "Французский (метрополия)",
  "canadian french": "Канадский французский",
  "quebec french": "Квебекский",
  "middle dialect": "Средний диалект",
  "northern dialect": "Северный диалект",
  "southern dialect": "Южный диалект",
  "coastal dialect": "Южнобережный",
  "steppe dialect": "Степной",
};

function isStandardVariant(v?: string | null): boolean {
  if (!v) return false;
  const s = v.trim().toLowerCase();
  return s.startsWith("standard") || s.startsWith("стандарт") || s.startsWith("литератур");
}

function localizeVariant(raw?: string | null): string {
  if (!raw) return "Вариант";
  let s = raw.trim();
  s = s.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  if (/^standard\b/i.test(s)) return "Стандартный";
  const key = s.toLowerCase();
  if (VARIANT_RU[key]) return VARIANT_RU[key];
  const dialectMatch = key.match(/^(.+?)\s+dialect$/);
  if (dialectMatch) {
    const baseKey = dialectMatch[1] + " dialect";
    if (VARIANT_RU[baseKey]) return VARIANT_RU[baseKey];
  }
  return s;
}

function variantDedupKey(raw?: string | null): string {
  return localizeVariant(raw).toLowerCase().trim();
}

interface LanguageGroup {
  code: string;
  name: string;
  family?: string;
  base?: LanguageProfile;
  variants: LanguageProfile[];
}

interface LanguageProfileSelectorProps {
  onSelectExisting: (profile: LanguageProfile) => void;
  onCreateNew: () => void;
  onCreateDialect?: (locked: { code: string; name: string }) => void;
  onCancel: () => void;
}

export function LanguageProfileSelector({
  onSelectExisting,
  onCreateNew,
  onCreateDialect,
  onCancel,
}: LanguageProfileSelectorProps) {
  const [profiles, setProfiles] = useState<LanguageProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeGroup, setActiveGroup] = useState<LanguageGroup | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const platformLang = getPlatformLanguage();

  useEffect(() => {
    (async () => {
      setIsLoading(true);
      try {
        const data = await languageProfileService.getAllProfiles();
        setProfiles(data);
      } catch (e) {
        console.error("Error loading profiles:", e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const groups = useMemo<LanguageGroup[]>(() => {
    const map = new Map<string, LanguageGroup>();
    for (const p of profiles) {
      // Group by canonical code so ISO-2/ISO-3 duplicates (tt/tat, cmn/zh)
      // collapse into a single language entry sharing one profile set.
      const key = getCanonicalLanguageCode(p.language_code) || p.language_code;
      if (!map.has(key)) {
        map.set(key, {
          code: key,
          name: p.language_name,
          family: p.language_family,
          variants: [],
        });
      }
      const g = map.get(key)!;
      if (!p.language_variant || isStandardVariant(p.language_variant)) {
        if (!g.base) g.base = p;
        g.name = p.language_name;
      } else {
        g.variants.push(p);
      }
    }
    for (const g of map.values()) {
      const seen = new Map<string, LanguageProfile>();
      for (const v of g.variants) {
        const key = variantDedupKey(v.language_variant);
        const prev = seen.get(key);
        if (!prev || (v.is_confirmed && !prev.is_confirmed)) {
          seen.set(key, v);
        }
      }
      g.variants = Array.from(seen.values()).sort((a, b) =>
        localizeVariant(a.language_variant).localeCompare(localizeVariant(b.language_variant), "ru")
      );
    }
    return Array.from(map.values()).sort((a, b) =>
      resolveLanguageLabel(a.code, a.name, platformLang).localeCompare(
        resolveLanguageLabel(b.code, b.name, platformLang)
      )
    );
  }, [profiles, platformLang]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) => {
      const label = resolveLanguageLabel(g.code, g.name, platformLang).toLowerCase();
      return label.includes(q) || g.code.toLowerCase().includes(q);
    });
  }, [groups, query, platformLang]);

  const openGroup = (g: LanguageGroup) => {
    const defaultId = g.base?.id ?? g.variants[0]?.id ?? null;
    setSelectedVariantId(defaultId);
    setActiveGroup(g);
  };

  const closeGroup = () => {
    setActiveGroup(null);
    setSelectedVariantId(null);
  };

  const handleSelect = () => {
    if (!activeGroup) return;
    const selectedProfile: LanguageProfile | null =
      activeGroup.base && activeGroup.base.id === selectedVariantId
        ? activeGroup.base
        : activeGroup.variants.find((v) => v.id === selectedVariantId) ?? null;
    if (selectedProfile) onSelectExisting(selectedProfile);
  };

  const handleCreateDialectClick = () => {
    if (!activeGroup) return;
    if (onCreateDialect) {
      onCreateDialect({ code: activeGroup.code, name: activeGroup.name });
    } else {
      onCreateNew();
    }
  };

  return (
    <div className="flex flex-col h-full sm:h-auto sm:max-h-[85vh]">
      {/* ===== HEADER ===== */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary to-primary/80 shrink-0">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-2 left-4 text-3xl">🌍</div>
          <div className="absolute top-6 right-6 text-2xl">✨</div>
          <div className="absolute bottom-1 left-1/2 text-xl">🗣️</div>
        </div>
        <div className="relative flex items-center gap-3 px-4 py-4 sm:px-6 sm:py-5">
          {activeGroup ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={closeGroup}
              className="shrink-0 text-white/90 hover:text-white hover:bg-white/20"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
          ) : (
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <Languages className="w-5 h-5 text-white" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
              {activeGroup
                ? resolveLanguageLabel(activeGroup.code, activeGroup.name, platformLang)
                : "Выбери язык"}
            </h2>
            <p className="text-xs sm:text-sm text-white/80 mt-0.5">
              {activeGroup
                ? "Выбран стандартный вариант — можно сменить"
                : "Выберите язык из списка или добавьте новый"}
            </p>
          </div>
          {activeGroup ? (
            <div className="shrink-0 rounded-lg overflow-hidden bg-white/20 shadow-lg">
              {getLanguageFlagUrl(activeGroup.code) ? (
                <img
                  src={getLanguageFlagUrl(activeGroup.code)!}
                  alt={activeGroup.name}
                  className="w-12 h-12 sm:w-14 sm:h-14 object-cover"
                  style={activeGroup.code === "crh" ? { objectPosition: "15% 15%" } : undefined}
                />
              ) : (
                <div className="w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center">
                  <Globe className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                </div>
              )}
            </div>
          ) : (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <Languages className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
          )}
        </div>
      </div>

      {/* ===== CONTENT ===== */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y bg-background [-webkit-overflow-scrolling:touch]">
        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-16 gap-4"
            >
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Загружаем языки…</p>
            </motion.div>
          ) : activeGroup ? (
            <DialectView
              key="dialect"
              group={activeGroup}
              selectedVariantId={selectedVariantId}
              onSelectVariant={setSelectedVariantId}
              onCreateDialect={handleCreateDialectClick}
            />
          ) : groups.length === 0 ? (
            <EmptyState onCreateNew={onCreateNew} onCancel={onCancel} />
          ) : (
            <LanguageList
              key="list"
              groups={filteredGroups}
              query={query}
              onQueryChange={setQuery}
              onOpenGroup={openGroup}
              onCreateNew={onCreateNew}
            />
          )}
        </AnimatePresence>
      </div>

      {/* ===== FOOTER ===== */}
      {!isLoading && (
        <div className="shrink-0 border-t bg-background/95 backdrop-blur-sm px-4 py-3 sm:px-6 sm:py-4">
          {activeGroup ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <Button variant="ghost" onClick={closeGroup} className="hidden sm:inline-flex">
                Назад
              </Button>
              <Button
                variant="ghost"
                onClick={onCancel}
                className="sm:hidden flex-1"
              >
                Отмена
              </Button>
              <Button
                variant="ghost"
                onClick={onCancel}
                className="hidden sm:inline-flex"
              >
                Отмена
              </Button>
              <Button
                onClick={handleSelect}
                disabled={!selectedVariantId}
                className="flex-1 sm:flex-none bg-gradient-to-r from-primary to-primary/90"
              >
                Продолжить
              </Button>
            </div>
          ) : groups.length === 0 ? null : (
            <div className="flex items-center gap-2 sm:gap-3">
              <Button
                variant="outline"
                onClick={onCreateNew}
                className="flex-1 sm:flex-none gap-2"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Не нашёлся нужный язык</span>
                <span className="sm:hidden">Новый язык</span>
              </Button>
              <Button variant="ghost" onClick={onCancel} className="hidden sm:inline-flex">
                Отмена
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LanguageList({
  groups,
  query,
  onQueryChange,
  onOpenGroup,
  onCreateNew,
}: {
  groups: LanguageGroup[];
  query: string;
  onQueryChange: (q: string) => void;
  onOpenGroup: (g: LanguageGroup) => void;
  onCreateNew: () => void;
}) {
  const platformLang = getPlatformLanguage();

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 12 }}
      transition={{ duration: 0.2 }}
      className="p-3 sm:p-4 space-y-3"
    >
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Поиск языка..."
          className="pl-9 h-11 rounded-xl border-muted-foreground/20 focus-visible:ring-primary/40"
        />
        {query && (
          <button
            onClick={() => onQueryChange("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {groups.map((g, i) => {
          const label = resolveLanguageLabel(g.code, g.name, platformLang);
          const flag = getLanguageFlagUrl(g.code);
          return (
            <motion.button
              key={g.code}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.4) }}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onOpenGroup(g)}
              className="flex items-center gap-3 p-3 sm:p-3.5 rounded-xl border border-border/60 bg-card hover:border-primary/40 hover:shadow-sm hover:bg-accent/30 transition-all text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-border/40">
                {flag ? (
                  <img
                    src={flag}
                    alt=""
                    className="w-7 h-[21px] rounded-sm object-cover"
                    style={g.code === "crh" ? { objectPosition: "15% 15%" } : undefined}
                    loading="lazy"
                  />
                ) : (
                  <Globe className="w-5 h-5 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate text-foreground">{label}</div>
                {g.family && (
                  <div className="text-xs text-muted-foreground truncate">{g.family}</div>
                )}
              </div>
              <ChevronLeft className="w-4 h-4 text-muted-foreground rotate-180 shrink-0" />
            </motion.button>
          );
        })}
      </div>

      {groups.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-12 gap-3"
        >
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center opacity-70">
            <Globe className="w-8 h-8 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">Ничего не найдено</p>
            <p className="text-xs text-muted-foreground mt-1">
              Попробуйте другой запрос или добавьте новый язык
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onCreateNew} className="gap-2 mt-1">
            <Plus className="w-4 h-4" />
            Добавить язык
          </Button>
        </motion.div>
      )}
    </motion.div>
  );
}

function DialectView({
  group,
  selectedVariantId,
  onSelectVariant,
  onCreateDialect,
}: {
  group: LanguageGroup;
  selectedVariantId: string | null;
  onSelectVariant: (id: string | null) => void;
  onCreateDialect: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.2 }}
      className="p-3 sm:p-4 space-y-2"
    >
      {group.base && (
        <DialectRow
          label="Стандартный"
          description="Литературная норма языка"
          onClick={() => onSelectVariant(group.base!.id)}
          confirmed={group.base.is_confirmed}
          selected={selectedVariantId === group.base.id}
        />
      )}
      {group.variants.map((v) => (
        <DialectRow
          key={v.id}
          label={localizeVariant(v.language_variant)}
          description={v.language_subfamily || v.cultural_notes || undefined}
          onClick={() => onSelectVariant(v.id)}
          confirmed={v.is_confirmed}
          selected={selectedVariantId === v.id}
        />
      ))}
      {!group.base && group.variants.length === 0 && (
        <div className="text-center py-8 text-sm text-muted-foreground">
          Пока нет вариантов для этого языка.
        </div>
      )}

      <Button
        variant="outline"
        className="w-full gap-2 mt-3 rounded-xl h-11"
        onClick={onCreateDialect}
      >
        <Sparkles className="w-4 h-4 text-primary" />
        Тут нет нужного мне диалекта
      </Button>
    </motion.div>
  );
}

function DialectRow({
  label,
  description,
  onClick,
  confirmed,
  selected,
}: {
  label: string;
  description?: string;
  onClick: () => void;
  confirmed?: boolean;
  selected?: boolean;
}) {
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.005 }}
      whileTap={{ scale: 0.995 }}
      onClick={onClick}
      aria-pressed={selected}
      className={`w-full flex items-center gap-3 p-3 sm:p-3.5 rounded-xl border transition-all text-left ${
        selected
          ? "border-primary bg-primary/8 ring-1 ring-primary/30 shadow-sm"
          : "border-border/60 bg-card hover:border-primary/40 hover:bg-accent/30 hover:shadow-sm"
      }`}
    >
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm truncate flex items-center gap-2">
          {label}
          {selected && (
            <Badge variant="default" className="text-[10px] py-0 px-1.5 h-4 bg-primary">
              выбрано
            </Badge>
          )}
        </div>
        {description && (
          <div className="text-xs text-muted-foreground truncate mt-0.5">{description}</div>
        )}
      </div>
    </motion.button>
  );
}

function EmptyState({ onCreateNew, onCancel }: { onCreateNew: () => void; onCancel: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center py-12 px-4 gap-4"
    >
      <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
        <Globe className="w-10 h-10 text-muted-foreground" />
      </div>
      <div className="text-center max-w-xs">
        <p className="text-base font-semibold text-foreground">Пока нет ни одного языка</p>
        <p className="text-sm text-muted-foreground mt-1">
          Будьте первым — добавьте язык на платформу
        </p>
      </div>
      <Button onClick={onCreateNew} className="w-full max-w-xs gap-2 bg-gradient-to-r from-primary to-primary/90">
        <Plus className="w-4 h-4" />
        Добавить первый язык
      </Button>
      <Button variant="ghost" onClick={onCancel} size="sm">
        Отмена
      </Button>
    </motion.div>
  );
}
