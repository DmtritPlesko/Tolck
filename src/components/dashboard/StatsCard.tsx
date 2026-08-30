import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";

interface StatsCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  subValue?: string;
  color: string;
  delay?: number;
}

export const StatsCard = ({ icon: Icon, label, value, subValue, color, delay = 0 }: StatsCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      whileHover={{ scale: 1.02 }}
      className="bg-card rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-kid border-2 border-transparent hover:border-primary/20 transition-all"
    >
      <div className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl ${color} flex items-center justify-center mb-2 sm:mb-4`}>
        <Icon className="w-4 h-4 sm:w-6 sm:h-6 text-white" />
      </div>
      <p className="text-muted-foreground text-[10px] sm:text-sm font-medium mb-0.5 sm:mb-1 truncate">{label}</p>
      <p className="text-xl sm:text-3xl font-black text-foreground leading-tight">{value}</p>
      {subValue && (
        <p className="text-[10px] sm:text-sm text-muted-foreground mt-0.5 sm:mt-1 truncate">{subValue}</p>
      )}
    </motion.div>
  );
};
