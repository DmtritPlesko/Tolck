import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { User } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";

interface AvatarUploaderProps {
  userId: string;
  avatarUrl: string | null;
  onChange?: (url: string) => void;
  className?: string;
  editable?: boolean;
}

export const AvatarUploader = ({
  userId,
  avatarUrl,
  onChange,
  className = "h-24 w-24 sm:h-48 sm:w-48",
  editable = true,
}: AvatarUploaderProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const [localUrl, setLocalUrl] = useState<string | null>(avatarUrl);

  const currentUrl = localUrl ?? avatarUrl;

  const handleClick = () => {
    if (!editable || uploading) return;
    inputRef.current?.click();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: t("fileTooLarge") || "Файл слишком большой",
        description: t("maxSize") || "Макс. 2 МБ",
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
      onChange?.(url);
      toast({ title: t("avatarUpdated") || "Аватар обновлён" });
    } catch (err: any) {
      toast({
        title: t("uploadError") || "Ошибка загрузки",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className={`relative shrink-0 ${className}`}>
      <motion.div
        onClick={handleClick}
        className={`w-full h-full rounded-full overflow-hidden bg-white/20 border-4 border-white/40 shadow-lg ${editable ? "cursor-pointer" : ""} flex items-center justify-center`}
        whileHover={editable ? { scale: 1.05 } : undefined}
        whileTap={editable ? { scale: 0.95 } : undefined}
        animate={{ scale: [1, 1.02, 1] }}
        transition={{ duration: 3, repeat: Infinity }}
      >
        {currentUrl ? (
          <img src={currentUrl} alt="avatar" className="w-full h-full object-cover" />
        ) : (
          <User className="w-1/2 h-1/2 text-white/70" strokeWidth={1.5} />
        )}
      </motion.div>
      {editable && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleUpload}
          />
        </>
      )}
    </div>
  );
};
