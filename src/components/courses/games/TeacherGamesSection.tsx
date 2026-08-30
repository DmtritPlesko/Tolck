import { useEffect, useState, useCallback } from "react";
import { Plus, Play, Pencil, Trash2, Target, Grid3X3, Plane, Puzzle } from "lucide-react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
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
import { useToast } from "@/hooks/use-toast";
import { teacherGamesService, type TeacherGame, type TeacherGameType } from "@/services/teacherGamesService";
import { TeacherGameEditor } from "./TeacherGameEditor";
import { TeacherGamePlayer } from "./TeacherGamePlayer";
import { TeacherGameShareButton } from "./TeacherGameShareButton";

import asteroidImg from "@/assets/games/asteroid.png";
import catPilot from "@/assets/games/cat-pilot.png";
import capybaraTicTacToe from "@/assets/games/capybara-tictactoe-master.png";
import puzzlePiecesImg from "@/assets/games/puzzle-pieces.png";
import matchPairsImg from "@/assets/games/match-pairs-character.png";

interface Props {
  ownerId: string;
  moduleId: string;
  courseId?: string | null;
  languageProfileId?: string | null;
  targetLanguage?: string;
}

const GAME_META: Record<
  TeacherGameType,
  {
    label: string;
    icon: React.ReactNode;
    gradient: string;
    image: string;
    defaultDescription: string;
  }
> = {
  soup: {
    label: "Суп-переводчик",
    icon: <span className="text-2xl">🥕</span>,
    gradient: "from-orange-500 via-amber-500 to-yellow-500",
    image: "🫕",
    defaultDescription: "Собери предложение по порядку",
  },
  tictactoe: {
    label: "Крестики-нолики",
    icon: <Grid3X3 className="w-7 h-7 text-white drop-shadow-md" />,
    gradient: "from-amber-400 via-orange-400 to-red-400",
    image: capybaraTicTacToe,
    defaultDescription: "Переведи слово — сделай ход",
  },
  plane: {
    label: "Кот-пилот",
    icon: <Plane className="w-7 h-7 text-white drop-shadow-md rotate-[-30deg]" />,
    gradient: "from-sky-400 via-cyan-400 to-blue-500",
    image: catPilot,
    defaultDescription: "Лети сквозь облака с переводами",
  },
  blaster: {
    label: "Бластер",
    icon: <Target className="w-7 h-7 text-white drop-shadow-md" />,
    gradient: "from-orange-400 via-amber-400 to-yellow-300",
    image: asteroidImg,
    defaultDescription: "Стреляй по правильным переводам",
  },
  match_pairs: {
    label: "Найди пару",
    icon: <Grid3X3 className="w-7 h-7 text-white drop-shadow-md" />,
    gradient: "from-pink-500 via-rose-400 to-red-400",
    image: matchPairsImg,
    defaultDescription: "Соедини слова с переводами",
  },
  froggy: {
    label: "Лягушка ищет берег",
    icon: <span className="text-2xl">🪷</span>,
    gradient: "from-emerald-500 via-green-500 to-teal-500",
    image: "🐸",
    defaultDescription: "Отвечай правильно и допрыгай до берега",
  },
  puzzle: {
    label: "Пазл",
    icon: <Puzzle className="w-7 h-7 text-white drop-shadow-md" />,
    gradient: "from-emerald-400 via-teal-500 to-cyan-500",
    image: puzzlePiecesImg,
    defaultDescription: "Собери картинку, разгадывая слова",
  },
};

export function TeacherGamesSection({
  ownerId,
  moduleId,
  courseId,
  languageProfileId,
  targetLanguage,
}: Props) {
  const { toast } = useToast();
  const [games, setGames] = useState<TeacherGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherGame | null>(null);
  const [playing, setPlaying] = useState<TeacherGame | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await teacherGamesService.listByModule(moduleId);
      setGames(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [moduleId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await teacherGamesService.remove(deleteId);
      toast({ title: "Игра удалена" });
      setDeleteId(null);
      load();
    } catch (err) {
      console.error(err);
      toast({ title: "Не удалось удалить", variant: "destructive" });
    }
  };

  return (
    <section className="rounded-3xl p-6 md:p-8 bg-gradient-to-br from-indigo-50 via-purple-50/70 to-pink-50/50 border border-indigo-100/60 shadow-lg">
      <div className="flex items-center justify-between mb-5 pb-3 border-b border-indigo-200/50">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md">
            <span className="text-xl">🎮</span>
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground">Мои игры</h3>
            <p className="text-xs text-muted-foreground">
              Кастомные игры с вашими предложениями и грамматикой
            </p>
          </div>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setEditorOpen(true);
          }}
          size="sm"
          className="gap-1"
        >
          <Plus className="w-4 h-4" /> Создать
        </Button>
      </div>

      {loading ? (
        <div className="py-8 text-center text-muted-foreground text-sm">Загрузка…</div>
      ) : games.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-muted-foreground mb-3">
            Пока нет собственных игр. Создайте первую — задайте свои предложения,
            грамматическую тему, и AI будет использовать их как эталон.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:gap-6">
          {games.map((g) => {
            const meta = GAME_META[g.game_type];
            const itemCount = g.content?.items?.length || 0;
            const isEmojiImage = meta.image.length <= 2;
            return (
              <motion.div
                key={g.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.02, y: -4 }}
                className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br ${meta.gradient} cursor-pointer active:scale-95 transition-transform`}
              >
                <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />

                {/* Mobile */}
                <div className="flex flex-col items-center text-center px-3 pt-4 pb-3 md:hidden relative z-10">
                  {isEmojiImage ? (
                    <div className="text-5xl mb-1 drop-shadow-lg">{meta.image}</div>
                  ) : (
                    <img src={meta.image} alt={meta.label} className="w-20 h-20 object-contain mb-2 drop-shadow-lg" />
                  )}
                  <span className="text-[10px] uppercase tracking-wide bg-white/20 px-1.5 py-0.5 rounded text-white/90">
                    {meta.label}
                  </span>
                  <h4 className="font-bold text-sm text-white drop-shadow-md mt-1 line-clamp-1">
                    {g.title}
                  </h4>
                  <p className="text-[11px] text-white/70 mt-0.5 line-clamp-2">
                    {g.description || meta.defaultDescription}
                  </p>
                  <div className="flex items-center justify-center gap-1 mt-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-white/90 hover:text-white hover:bg-white/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlaying(g);
                      }}
                    >
                      <Play className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-white/90 hover:text-white hover:bg-white/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditing(g);
                        setEditorOpen(true);
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <div onClick={(e) => e.stopPropagation()}>
                      <TeacherGameShareButton
                        game={g}
                        onUpdate={load}
                        triggerVariant="ghost"
                        triggerClassName="h-7 w-7 p-0 text-white/90 hover:text-white hover:bg-white/10"
                        iconOnly
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-white/90 hover:text-white hover:bg-white/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteId(g.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Desktop */}
                <div className="hidden md:block p-5">
                  {isEmojiImage ? (
                    <div className="absolute -bottom-2 -right-2 text-7xl opacity-90 group-hover:scale-110 transition-transform">
                      {meta.image}
                    </div>
                  ) : (
                    <img
                      src={meta.image}
                      alt={meta.label}
                      loading="lazy"
                      className="absolute -bottom-4 -right-4 w-32 h-32 object-contain opacity-80 group-hover:scale-110 transition-transform"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                      {meta.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[10px] uppercase tracking-wide bg-white/20 px-1.5 py-0.5 rounded text-white/90">
                          {meta.label}
                        </span>
                        <span className="text-[10px] text-white/70">{itemCount} пар</span>
                      </div>
                      <h4 className="font-bold text-lg text-white drop-shadow-md truncate">
                        {g.title}
                      </h4>
                      <p className="text-sm text-white/80 line-clamp-2">
                        {g.description || meta.defaultDescription}
                      </p>
                    </div>
                  </div>
                  <div className="relative z-10 flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 gap-1 text-white/90 hover:text-white hover:bg-white/10 px-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlaying(g);
                      }}
                    >
                      <Play className="w-3.5 h-3.5" /> Играть
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-white/90 hover:text-white hover:bg-white/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditing(g);
                        setEditorOpen(true);
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <div onClick={(e) => e.stopPropagation()}>
                      <TeacherGameShareButton
                        game={g}
                        onUpdate={load}
                        triggerVariant="ghost"
                        triggerClassName="h-8 w-8 p-0 text-white/90 hover:text-white hover:bg-white/10"
                        iconOnly
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-white/90 hover:text-white hover:bg-white/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteId(g.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <TeacherGameEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        editing={editing}
        moduleId={moduleId}
        courseId={courseId}
        languageProfileId={languageProfileId}
        targetLanguage={targetLanguage}
        ownerId={ownerId}
        onSaved={load}
      />

      {playing && (
        <TeacherGamePlayer game={playing} onClose={() => setPlaying(null)} />
      )}

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить игру?</AlertDialogTitle>
            <AlertDialogDescription>
              Это действие нельзя отменить. Гостевая ссылка также перестанет работать.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Удалить</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
