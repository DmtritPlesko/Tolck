import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Heart, Trash2, ChevronDown, ChevronUp, 
  Languages, UtensilsCrossed, PartyPopper, 
  MapPin, Landmark, Globe, Music, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { t } from "@/lib/i18n";
import { resolveLanguageLabel } from "@/lib/languageNames";
import { getPlatformLanguage } from "@/lib/platformLanguage";

interface FavoriteFact {
  id: string;
  fact_type: string;
  fact_content: string;
  language_name: string;
  language_code: string;
  saved_at: string;
}

interface FavoriteFactsProps {
  userId: string;
}

const factTypeConfig: Record<string, { 
  icon: React.ReactNode; 
  labelKey: string; 
  gradient: string;
}> = {
  food: { icon: <UtensilsCrossed className="w-3 h-3" />, labelKey: "factFood", gradient: "from-orange-400 to-red-400" },
  holiday: { icon: <PartyPopper className="w-3 h-3" />, labelKey: "factHoliday", gradient: "from-pink-400 to-purple-400" },
  geography: { icon: <MapPin className="w-3 h-3" />, labelKey: "factGeography", gradient: "from-green-400 to-teal-400" },
  traditions: { icon: <Landmark className="w-3 h-3" />, labelKey: "factTraditions", gradient: "from-amber-400 to-yellow-400" },
  history: { icon: <Globe className="w-3 h-3" />, labelKey: "factHistory", gradient: "from-indigo-400 to-blue-400" },
  music: { icon: <Music className="w-3 h-3" />, labelKey: "factMusic", gradient: "from-fuchsia-400 to-rose-400" },
  linguistic: { icon: <Languages className="w-3 h-3" />, labelKey: "factLinguistic", gradient: "from-cyan-400 to-blue-400" },
};

export function FavoriteFacts({ userId }: FavoriteFactsProps) {
  const [facts, setFacts] = useState<FavoriteFact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetchFavorites();
  }, [userId]);

  const fetchFavorites = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("favorite_facts")
        .select("*")
        .eq("user_id", userId)
        .order("saved_at", { ascending: false });
      if (error) throw error;
      setFacts(data || []);
    } catch (err) {
      console.error("Error fetching favorites:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemove = async (id: string) => {
    setDeletingId(id);
    try {
      const { error } = await supabase.from("favorite_facts").delete().eq("id", id);
      if (error) throw error;
      setFacts(prev => prev.filter(f => f.id !== id));
      toast.success(t("factRemovedFromFav"));
    } catch (err) {
      console.error("Error removing favorite:", err);
      toast.error(t("factRemoveError"));
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-white rounded-3xl p-6 shadow-xl">
        <div className="flex items-center justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      </motion.div>
    );
  }

  if (facts.length === 0) return null;

  const displayedFacts = isExpanded ? facts : facts.slice(0, 2);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 }}
      className="bg-white rounded-3xl p-6 shadow-xl"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-pink-500" fill="currentColor" />
          <h3 className="font-bold text-foreground text-lg">{t("favoriteFacts")}</h3>
          <Badge variant="secondary" className="text-xs">{facts.length}</Badge>
        </div>
        {facts.length > 2 && (
          <Button variant="ghost" size="sm" onClick={() => setIsExpanded(!isExpanded)} className="text-primary">
            {isExpanded ? (
              <>{t("collapse")} <ChevronUp className="w-4 h-4 ml-1" /></>
            ) : (
              <>{t("showAll")} <ChevronDown className="w-4 h-4 ml-1" /></>
            )}
          </Button>
        )}
      </div>

      <div className="space-y-3">
        <AnimatePresence mode="popLayout">
          {displayedFacts.map((fact, index) => {
            const config = factTypeConfig[fact.fact_type] || factTypeConfig.traditions;
            return (
              <motion.div
                key={fact.id}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: index * 0.05 }}
                className="group relative bg-gradient-to-r from-gray-50 to-white rounded-2xl p-4 border border-gray-100 hover:border-gray-200 transition-colors"
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <Badge className={`bg-gradient-to-r ${config.gradient} text-white border-0 text-xs shrink-0`}>
                    {config.icon}
                    <span className="ml-1">{t(config.labelKey as any)}</span>
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-red-500"
                    onClick={() => handleRemove(fact.id)}
                    disabled={deletingId === fact.id}
                  >
                    {deletingId === fact.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </Button>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed mb-2">{fact.fact_content}</p>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Languages className="w-3 h-3" />
                  <span>{resolveLanguageLabel(fact.language_code, fact.language_name, getPlatformLanguage())}</span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
