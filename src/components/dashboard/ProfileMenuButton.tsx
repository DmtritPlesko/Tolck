import { useRef, useState } from "react";
import { User, GraduationCap, Camera, X } from "lucide-react";
import { motion } from "framer-motion";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface ProfileMenuButtonProps {
  userId: string;
  avatarUrl: string | null;
  roleLabel: string;
  teacherName: string | null;
  onAvatarChange?: (url: string) => void;
}

export const ProfileMenuButton = ({
  userId,
  avatarUrl,
  roleLabel,
  teacherName,
  onAvatarChange,
}: ProfileMenuButtonProps) => {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [localUrl, setLocalUrl] = useState<string | null>(avatarUrl);

  const currentUrl = localUrl ?? avatarUrl;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "Файл слишком большой",
        description: "Макс. 2 МБ",
        variant: "destructive",
      });
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const filePath = `${userId}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      const url = `${data.publicUrl}?t=${Date.now()}`;
      await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId);
      setLocalUrl(url);
      onAvatarChange?.(url);
      toast({ title: "Аватар обновлён" });
    } catch (err: any) {
      toast({
        title: "Ошибка загрузки",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const MenuItem = ({
    icon: Icon,
    iconColorClass,
    bgColorClass,
    label,
    value,
    onClick,
    disabled,
  }: {
    icon: React.ElementType;
    iconColorClass: string;
    bgColorClass: string;
    label: string;
    value?: string;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <div
      role={onClick ? "button" : undefined}
      onClick={onClick}
      className={`flex items-center gap-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-2xl p-3 ${
        onClick && !disabled ? "active:scale-[0.98] transition cursor-pointer" : ""
      } ${disabled ? "opacity-70" : ""}`}
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${bgColorClass}`}>
        <Icon className={`w-5 h-5 ${iconColorClass}`} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-slate-500">{label}</div>
        {value && <div className="text-[13px] font-bold text-slate-900 truncate">{value}</div>}
      </div>
    </div>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Профиль"
          className="relative h-12 w-12 rounded-full overflow-hidden bg-white/20 border-2 border-white/40 shadow-lg flex items-center justify-center active:scale-95 transition"
        >
          {currentUrl ? (
            <img src={currentUrl} alt="avatar" className="w-full h-full object-cover" />
          ) : (
            <User className="w-6 h-6 text-white/80" strokeWidth={1.5} />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-[70vw] max-w-[260px] p-0 gap-0 border border-black/5 bg-white/95 backdrop-blur-xl text-slate-800 rounded-3xl overflow-hidden shadow-2xl origin-top-right"
      >
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-slate-100">
            <div className="flex items-center gap-2 text-base font-black text-slate-900">
              <User className="w-5 h-5 text-primary" /> Профиль
            </div>
            <PopoverPrimitive.Close className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition">
              <X className="w-4 h-4" />
            </PopoverPrimitive.Close>
          </div>

          <div className="p-3 space-y-2">
            <MenuItem
              icon={User}
              iconColorClass="text-primary"
              bgColorClass="bg-primary/10"
              label="Статус"
              value={roleLabel}
            />
            {teacherName && (
              <MenuItem
                icon={GraduationCap}
                iconColorClass="text-emerald-600"
                bgColorClass="bg-emerald-100"
                label="Преподаватель"
                value={teacherName}
              />
            )}
            <MenuItem
              icon={Camera}
              iconColorClass="text-amber-600"
              bgColorClass="bg-amber-100"
              label={uploading ? "Загрузка..." : "Сменить фото"}
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            />
          </div>
        </motion.div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleUpload}
        />
      </PopoverContent>
    </Popover>
  );
};
