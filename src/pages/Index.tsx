import { useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Play, BookOpen, Trophy, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import ScrambleText from "@/components/ui/ScrambleText";
import { getPlatformLanguage, setPlatformLanguage, LANG_LABELS, type PlatformLang } from "@/lib/platformLanguage";
import { t } from "@/lib/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SEO } from "@/components/SEO";
import { TryItYourself } from "@/components/home/TryItYourself";
import { BenefitsCarousel } from "@/components/home/BenefitsCarousel";
import howItWorks from "@/assets/home/how-it-works.png.asset.json";
import howItWorksMobile from "@/assets/home/how-it-works-mobile.png.asset.json";

import heroesGroup from "@/assets/home/heroes-group-new.png.asset.json";
import capybaraCta from "@/assets/characters/capybara-cta.webp";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";
const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lang, setLang] = useState<PlatformLang>(getPlatformLanguage);

  const handleLangChange = (val: string) => {
    const l = val as PlatformLang;
    setLang(l);
    setPlatformLanguage(l);
    // Force reload to apply translations everywhere
    setTimeout(() => window.location.reload(), 300);
  };

  return <div className="min-h-screen bg-primary overflow-hidden relative">
      <SEO
        title="ТОЛКЪ — AI-платформа для изучения языков малочисленных народов"
        description="Учите и сохраняйте редкие языки через интерактивные курсы, игры и AI-инструменты. Для учеников, учителей и родителей."
        path="/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "ТОЛКЪ",
          url: "https://tolk.lovable.app/",
          inLanguage: "ru",
          publisher: { "@type": "Organization", name: "ТОЛКЪ" },
        }}
      />
      {/* Floating letters and scripts background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {/* Floating language symbols */}
        {floatingLetters.map((item, index) => <motion.div key={index} initial={{
        opacity: 0
      }} animate={{
        opacity: [0.15, 0.3, 0.15],
        y: [0, item.floatY, 0],
        rotate: [item.rotate, item.rotate + 5, item.rotate]
      }} transition={{
        duration: item.duration,
        repeat: Infinity,
        delay: item.delay
      }} className={`absolute ${item.position} text-white font-bold select-none`} style={{
        fontSize: item.size
      }}>
            {item.text}
          </motion.div>)}
        
        {/* Decorative shapes */}
        <motion.div animate={{
        y: [0, -20, 0],
        rotate: [0, 5, 0]
      }} transition={{
        duration: 6,
        repeat: Infinity
      }} className="absolute top-20 left-[10%] w-16 h-16 bg-secondary rounded-full shadow-lg" />
        <motion.div animate={{
        y: [0, 15, 0],
        x: [0, 10, 0]
      }} transition={{
        duration: 5,
        repeat: Infinity,
        delay: 1
      }} className="absolute top-40 right-[15%] w-12 h-12 bg-accent rounded-2xl shadow-lg rotate-12" />
        <motion.div animate={{
        scale: [1, 1.1, 1]
      }} transition={{
        duration: 4,
        repeat: Infinity
      }} className="absolute bottom-32 left-[5%] w-10 h-10 bg-green rounded-full shadow-lg" />
      </div>

      {/* Header */}
      <header className="relative z-10 px-6 py-4">
        <nav className="max-w-6xl mx-auto flex items-center justify-between">

          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2 ml-auto">
            <Select value={lang} onValueChange={handleLangChange}>
              <SelectTrigger aria-label="Language / Язык" className="w-auto bg-white/10 border-white/20 text-white rounded-xl h-9 px-3 text-sm gap-1 [&>svg]:text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.entries(LANG_LABELS) as [PlatformLang, string][]).map(([code, label]) => (
                  <SelectItem key={code} value={code}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {user && (
              <Button onClick={() => navigate("/dashboard")} className="bg-white text-primary font-bold py-2 px-6 rounded-xl hover:bg-white/90">
                {t("myDashboard")}
              </Button>
            )}
          </motion.div>
        </nav>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 px-6">
        <div className="max-w-6xl mx-auto pt-8 pb-4">
          <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-4">
            {/* Text Content */}
            <motion.div initial={{
            opacity: 0,
            y: 30
          }} animate={{
            opacity: 1,
            y: 0
          }} transition={{
            delay: 0.2
          }} className="flex-1 text-center lg:text-left">
              <p className="text-white/95 text-lg font-semibold mb-2 uppercase tracking-wide whitespace-pre-line">
                {t("welcomeTo")}
              </p>
              <h1 className="text-[5.625rem] sm:text-[6.75rem] lg:text-[9rem] font-normal text-white font-some-time-later tracking-[0.05em] block py-4 my-2 leading-[1]">
                <ScrambleText text="ТОЛКЪ" duration={2500} letterDelay={350} className="font-some-time-later font-normal tracking-[0.05em]" />
              </h1>
              
              <p className="text-xl sm:text-2xl text-white/90 mb-10 max-w-xl mx-auto lg:mx-0">
                {t("heroSubtitle")}
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <motion.div whileHover={{
                scale: 1.05
              }} whileTap={{
                scale: 0.95
              }}>
                  <Button className="bg-white text-primary text-lg py-6 px-10 gap-2 w-full sm:w-auto rounded-2xl font-bold shadow-lg hover:bg-white/95" onClick={() => navigate("/auth?mode=register")}>
                    <Play className="w-5 h-5" />
                    {t("register")}
                  </Button>
                </motion.div>
                <motion.div whileHover={{
                scale: 1.05
              }} whileTap={{
                scale: 0.95
              }}>
                  <Button variant="outline" className="text-lg py-6 px-10 gap-2 border-2 border-white/50 text-white hover:bg-white/10 w-full sm:w-auto rounded-2xl font-bold bg-transparent" onClick={() => navigate("/auth")}>
                    <BookOpen className="w-5 h-5" />
                    {t("login")}
                  </Button>
                </motion.div>
              </div>
            </motion.div>

            {/* Hero image */}
            <motion.div initial={{
            opacity: 0,
            scale: 0.8
          }} animate={{
            opacity: 1,
            scale: 1
          }} transition={{
            delay: 0.3,
            type: "spring",
            stiffness: 100
          }} className="flex-1 flex justify-center items-center">
              <img src={heroesGroup.url} alt="Дети в традиционных костюмах народов" className="h-[600px] object-contain drop-shadow-2xl" loading="eager" fetchPriority="high" decoding="async" width={640} height={960} />
            </motion.div>
          </div>
        </div>

        {/* How it works — cloud block */}
        <section aria-labelledby="how-it-works-heading" className="relative w-screen left-1/2 -translate-x-1/2 -mt-6 sm:-mt-10 mb-4 sm:mb-6">
          <h2 id="how-it-works-heading" className="sr-only">Как это работает</h2>
          {/* Cloud shape (SVG) with image strictly clipped to its contour */}
          <div className="relative w-full">
            {/* Mobile: vertically elongated cloud */}
            <svg
              viewBox="0 0 900 1700"
              preserveAspectRatio="none"
              className="block sm:hidden w-full h-auto scale-[1.15] drop-shadow-[0_18px_50px_rgba(0,0,0,0.18)]"
              aria-hidden="true"
            >
              <defs>
                <clipPath id="cloud-clip-mobile" clipPathUnits="userSpaceOnUse">
                  <path d="M150,300
                     C150,150 350,110 450,200
                     C560,90 780,150 760,300
                     C900,320 900,520 780,560
                     C900,600 900,800 780,840
                     C900,880 900,1080 780,1120
                     C900,1160 900,1350 760,1400
                     C780,1560 560,1610 450,1500
                     C350,1610 130,1560 150,1400
                     C10,1380 10,1180 130,1140
                     C10,1100 10,900 130,860
                     C10,820 10,620 130,580
                     C10,540 10,330 150,300 Z" />
                </clipPath>
              </defs>
              <path
                fill="#F5F1EA"
                d="M150,300
                   C150,150 350,110 450,200
                   C560,90 780,150 760,300
                   C900,320 900,520 780,560
                   C900,600 900,800 780,840
                   C900,880 900,1080 780,1120
                   C900,1160 900,1350 760,1400
                   C780,1560 560,1610 450,1500
                   C350,1610 130,1560 150,1400
                   C10,1380 10,1180 130,1140
                   C10,1100 10,900 130,860
                   C10,820 10,620 130,580
                   C10,540 10,330 150,300 Z"
              />
              <image
                href={howItWorksMobile.url}
                x="136.5"
                y="232.5"
                width="627"
                height="1235"
                preserveAspectRatio="xMidYMid meet"
                clipPath="url(#cloud-clip-mobile)"
              />
            </svg>
            {/* Desktop / tablet */}
            <svg
              viewBox="0 0 1600 900"
              preserveAspectRatio="none"
              className="hidden sm:block w-full h-auto scale-[1.15] drop-shadow-[0_25px_70px_rgba(0,0,0,0.18)]"
              aria-hidden="true"
            >
              <defs>
                <clipPath id="cloud-clip" clipPathUnits="userSpaceOnUse">
                  <path d="M180,720
                     C60,720 0,600 90,510
                     C-10,430 60,270 200,270
                     C160,130 340,50 460,140
                     C500,30 700,10 780,120
                     C850,20 1060,20 1120,140
                     C1240,50 1440,120 1420,270
                     C1560,290 1620,450 1500,540
                     C1610,640 1520,790 1380,780
                     C1360,900 1160,920 1080,820
                     C1020,930 820,930 760,820
                     C700,930 500,930 440,820
                     C360,920 160,900 140,780
                     C20,790 -40,650 90,540
                     C0,470 40,340 180,340
                     C170,330 175,725 180,720 Z" />
                </clipPath>
              </defs>
              <path
                fill="#F5F1EA"
                d="M180,720
                   C60,720 0,600 90,510
                   C-10,430 60,270 200,270
                   C160,130 340,50 460,140
                   C500,30 700,10 780,120
                   C850,20 1060,20 1120,140
                   C1240,50 1440,120 1420,270
                   C1560,290 1620,450 1500,540
                   C1610,640 1520,790 1380,780
                   C1360,900 1160,920 1080,820
                   C1020,930 820,930 760,820
                   C700,930 500,930 440,820
                   C360,920 160,900 140,780
                   C20,790 -40,650 90,540
                   C0,470 40,340 180,340
                   C170,330 175,725 180,720 Z"
              />
              <image
                href={howItWorks.url}
                x="143"
                y="96"
                width="1314"
                height="748"
                preserveAspectRatio="xMidYMid meet"
                clipPath="url(#cloud-clip)"
              />
            </svg>
            <img src={howItWorks.url} alt="Как это работает: 4 шага — настрой курс, ТОЛКЪ создаст курс, учись с удовольствием, делись курсами" className="sr-only" />
          </div>

        </section>

        <TryItYourself />

        {/* Audiences Section */}
        <section className="max-w-6xl mx-auto py-8">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-12">
            <h2 className="text-[2.25rem] sm:text-[2.7rem] text-white mb-4 font-extrabold font-sans">
              ТОЛКЪ — для <span className="text-yellow-400">каждого</span> 🌍
            </h2>
            <p className="text-lg text-white/80 max-w-2xl mx-auto">
              Выбери свою роль и начни прямо сейчас
            </p>
          </motion.div>

          <div className="grid lg:grid-cols-3 gap-6">
            {getAudiences().map((aud, index) => (
              <motion.div
                key={aud.label}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ y: -8 }}
                className={`${aud.bgColor} rounded-3xl p-8 shadow-xl flex flex-col`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-4xl">{aud.icon}</span>
                  <span className={`text-sm font-extrabold uppercase tracking-wide ${aud.labelColor}`}>
                    {aud.label}
                  </span>
                </div>

                <h3 className={`text-2xl font-extrabold mb-3 leading-tight ${aud.titleColor}`}>
                  {aud.title}
                </h3>
                <p className={`mb-5 ${aud.descColor}`}>{aud.description}</p>

                <div className="flex flex-wrap gap-2 mb-6">
                  {aud.tags.map((tag) => (
                    <span key={tag} className={`text-xs font-bold px-3 py-1.5 rounded-full ${aud.tagBg} ${aud.tagText}`}>
                      {tag}
                    </span>
                  ))}
                </div>

                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="mt-auto">
                  <Button
                    onClick={() => navigate(aud.ctaHref)}
                    className={`w-full font-bold py-6 rounded-2xl ${aud.ctaClass}`}
                  >
                    {aud.cta}
                  </Button>
                </motion.div>
              </motion.div>
            ))}
          </div>
        </section>

        <BenefitsCarousel />




        {/* CTA Section */}
        <section className="max-w-4xl mx-auto py-16">
          <motion.div initial={{
          opacity: 0,
          scale: 0.95
        }} whileInView={{
          opacity: 1,
          scale: 1
        }} viewport={{
          once: true
        }} className="bg-card rounded-[2rem] p-8 sm:p-12 text-center relative overflow-hidden shadow-2xl">
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-4 left-8 text-4xl">⭐</div>
              <div className="absolute bottom-8 right-12 text-5xl">🎯</div>
              <div className="absolute top-1/2 right-8 text-3xl">✨</div>
            </div>
            
            {/* Content: mobile = stacked (text on top, capybara below), desktop = capybara left + text right */}
            <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-end gap-6 sm:gap-8">
              {/* Capybara mascot — shown below text on mobile, left side on desktop */}
              <motion.img
                src={capybaraCta}
                alt="Капибара-маскот"
                className="order-2 sm:order-1 h-36 xs:h-44 sm:h-56 lg:h-72 object-contain pointer-events-none flex-shrink-0"
                initial={{ opacity: 0, x: -40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3, duration: 0.6 }}
              />
              
              <div className="order-1 sm:order-2 text-center sm:text-right flex-1 min-w-0">
                <h2 className="text-2xl xs:text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-black text-foreground mb-3 sm:mb-4 leading-tight">
                  <ScrambleText text={t("ctaTitle")} duration={2500} letterDelay={80} className="text-foreground" triggerOnView />
                </h2>
                <p className="text-base sm:text-lg text-muted-foreground mb-6 sm:mb-8">{t("ctaSubtitle")}</p>
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="inline-block">
                  <Button className="bg-primary text-white font-bold py-5 px-8 sm:py-6 sm:px-10 text-base sm:text-lg rounded-2xl shadow-lg hover:bg-primary/90 gap-2" onClick={() => navigate("/auth")}>
                    <Sparkles className="w-5 h-5" />
                    {t("ctaButton")}
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-8 border-t border-white/20">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src={tolkLogo.url} alt="ТОЛКЪ логотип" className="h-10 w-10 object-contain shrink-0" />
            <span className="text-2xl font-normal text-white font-some-time-later tracking-[0.05em]">ТОЛКЪ</span>
          </div>
          <p className="text-white/95 text-sm">{t("footerCopy")}</p>
        </div>
      </footer>
    </div>;
};

// Floating letters/words from different indigenous languages
const floatingLetters = [{
  text: "Ә",
  position: "top-[15%] left-[8%]",
  size: "2.5rem",
  floatY: -15,
  rotate: -5,
  duration: 5,
  delay: 0
}, {
  text: "Һ",
  position: "top-[25%] right-[12%]",
  size: "2rem",
  floatY: 12,
  rotate: 8,
  duration: 6,
  delay: 0.5
}, {
  text: "ᠮᠣᠩᠭᠣᠯ",
  position: "top-[45%] left-[3%]",
  size: "1.5rem",
  floatY: -10,
  rotate: -3,
  duration: 7,
  delay: 1
}, {
  text: "Ө",
  position: "bottom-[35%] right-[5%]",
  size: "2.2rem",
  floatY: 15,
  rotate: 5,
  duration: 5.5,
  delay: 0.3
}, {
  text: "Ү",
  position: "top-[60%] right-[18%]",
  size: "1.8rem",
  floatY: -12,
  rotate: -8,
  duration: 6.5,
  delay: 0.8
}, {
  text: "нохой",
  position: "bottom-[20%] left-[12%]",
  size: "1.3rem",
  floatY: 10,
  rotate: 3,
  duration: 5,
  delay: 1.2
}, {
  text: "Ң",
  position: "top-[10%] right-[25%]",
  size: "2rem",
  floatY: -8,
  rotate: 6,
  duration: 4.5,
  delay: 0.2
}, {
  text: "ᠪᠢᠴᠢᠭ",
  position: "bottom-[45%] left-[20%]",
  size: "1.4rem",
  floatY: 12,
  rotate: -4,
  duration: 6,
  delay: 0.7
}, {
  text: "Ҥ",
  position: "top-[35%] left-[18%]",
  size: "1.9rem",
  floatY: -14,
  rotate: 7,
  duration: 5.2,
  delay: 1.5
}, {
  text: "баатар",
  position: "bottom-[15%] right-[22%]",
  size: "1.2rem",
  floatY: 8,
  rotate: -2,
  duration: 4.8,
  delay: 0.4
}, {
  text: "Ӈ",
  position: "top-[55%] left-[25%]",
  size: "2.3rem",
  floatY: -10,
  rotate: -6,
  duration: 5.8,
  delay: 1.1
}, {
  text: "дахь",
  position: "bottom-[55%] right-[8%]",
  size: "1.1rem",
  floatY: 11,
  rotate: 4,
  duration: 6.2,
  delay: 0.9
}];
const getAudiences = () => [{
  icon: "👩‍🏫",
  label: "Преподаватель",
  labelColor: "text-black/70",
  title: "Создавай интерактивные курсы за минуты - не за месяцы",
  description: "Загрузи материалы,  а ТОЛКЪ сам выстроит уроки и упражнения. Больше творчества и живого общения, меньше рутины.",
  tags: ["🤖 Экономь часы и работай в удовольствие", "💸 Публикуй материалы - расскажи о себе!", "🌍 Создай современный курс даже для редкого языка ", "🎮 Вовлекай учеников с помощью мини-игр", "📊 Отслеживай прогресс и прикрепляй дз"],
  bgColor: "bg-[#FFD100]",
  titleColor: "text-black",
  descColor: "text-black/90",
  tagBg: "bg-white/20",
  tagText: "text-black",
  cta: "Начать создавать →",
  ctaClass: "bg-white text-black hover:bg-white/90",
  ctaHref: "/auth?mode=register&role=teacher",
}, {
  icon: "🎓",
  label: "Студент",
  labelColor: "text-[#1A56F0]",
  title: "Учи любой язык и создавай курсы по своим материалам",
  description: "ТОЛКЪ поможет тебе в обучении, создаст персональный курс или подберет готовые! ",
  tags: ["🎮 Игры и XP", "🗣 ИИ-диалоги", "📖 Загружай любимые тексты, песни и сказки и учись на их основе ", "📝 Готовься к контрольным или экзаменам на основе своих материалов, запоминая слова непроизвольно!", "🌏 Изучай культуру - интересные факты каждый день!"],
  bgColor: "bg-white",
  titleColor: "text-foreground",
  descColor: "text-muted-foreground",
  tagBg: "bg-[#1A56F0]/10",
  tagText: "text-[#1A56F0]",
  cta: "Начать учиться →",
  ctaClass: "bg-[#1A56F0] text-white hover:bg-[#1A56F0]/90",
  ctaHref: "/auth?mode=register&role=student",
}, {
  icon: "👨‍👩‍👧",
  label: "Родитель",
  labelColor: "text-white/90",
  title: "Помоги ребенку полюбить язык и культуру через игру",
  description: "Хочешь, чтобы ребенок изучал язык, но не знаешь, с чего начать? Выбери язык, а ТОЛКЪ сам подберёт или выстроит программу обучения.",
  tags: ["📊 Контроль прогресса", "🛡 Безопасная среда", "🫂 Помогай сохранять родной язык и культурную связь ", "🎮 Обучение без скуки с помощью игр!", "🎯 Под возраст"],
  bgColor: "bg-[#22C55E]",
  titleColor: "text-white",
  descColor: "text-white/90",
  tagBg: "bg-white/20",
  tagText: "text-white",
  cta: "Увлечь ребенка  →",
  ctaClass: "bg-white text-[#22C55E] hover:bg-white/90",
  ctaHref: "/auth?mode=register&role=parent",
}];
export default Index;