import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import benefit1 from "@/assets/home/benefits/benefit-79.png.asset.json";
import benefit2 from "@/assets/home/benefits/benefit-80.png.asset.json";
import benefit3 from "@/assets/home/benefits/benefit-81.png.asset.json";
import { cn } from "@/lib/utils";

const slides = [
  { src: benefit1.url, alt: "Любой материал превращается в готовый интерактивный курс" },
  { src: benefit2.url, alt: "Поддержка любых языков, включая редкие и малоресурсные" },
  { src: benefit3.url, alt: "Погружение в язык и культуру: кухня, традиции, география, история" },
];

export const BenefitsCarousel = () => {
  const [api, setApi] = useState<CarouselApi>();
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!api) return;
    setSelectedIndex(api.selectedScrollSnap());
    const onSelect = () => setSelectedIndex(api.selectedScrollSnap());
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  return (
    <section aria-labelledby="benefits-heading" className="max-w-6xl mx-auto py-8 px-2">
      <motion.h2
        id="benefits-heading"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-[2.25rem] sm:text-[2.7rem] text-white font-extrabold font-sans text-center mb-8"
      >
        Почему с нами классно учиться и обучать?
      </motion.h2>

      <Carousel opts={{ align: "center", loop: true }} setApi={setApi} className="w-full">
        <CarouselContent>
          {slides.map((slide, index) => (
            <CarouselItem
              key={slide.src}
              className={cn(
                "md:basis-3/5 lg:basis-1/2 transition-all duration-500 ease-out",
                selectedIndex === index
                  ? "scale-[1.06] z-10 opacity-100"
                  : "scale-[0.92] z-0 opacity-70"
              )}
            >
              <div className="rounded-3xl overflow-hidden border-4 border-white/30 bg-card shadow-2xl">
                <img
                  src={slide.src}
                  alt={slide.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto object-cover"
                />
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious className="left-2 sm:-left-6 bg-white text-primary border-none shadow-lg" />
        <CarouselNext className="right-2 sm:-right-6 bg-white text-primary border-none shadow-lg" />
      </Carousel>
    </section>
  );
};

export default BenefitsCarousel;
