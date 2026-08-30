import { useCallback, useRef, useState } from "react";

// Linguistic proximity fallback for browser voices
const LANGUAGE_FALLBACK: Record<string, string> = {
  "kk": "tr", "az": "tr", "uz": "tr", "tk": "tr", "ky": "tr",
  "bg": "ru", "sr": "ru", "mk": "ru", "be": "ru", "ka": "ru",
  "cs": "pl", "sk": "pl", "hr": "pl", "sl": "pl", "lv": "pl", "lt": "pl",
  "ca": "es", "gl": "es", "tl": "es", "ms": "es", "id": "es",
  "ro": "it", "el": "it",
  "no": "sv", "nb": "sv", "nn": "sv", "da": "sv", "fi": "sv", "et": "sv", "is": "sv",
  "hu": "de", "lb": "de", "yi": "de",
  "fa": "ar", "he": "ar", "ps": "ar", "ku": "ar",
  "ur": "hi", "bn": "hi", "ne": "hi", "mr": "hi", "pa": "hi", "gu": "hi", "ta": "hi", "si": "hi",
  "vi": "zh", "th": "zh", "my": "zh", "lo": "zh", "km": "zh",
  "sw": "en", "am": "en", "ha": "en", "yo": "en", "ig": "en", "af": "en",
};

// Currently only English is supported until paid API is connected
const SUPPORTED_LANGUAGES = ["en"];

export const useTTS = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const speak = useCallback((text: string, language: string = "en") => {
    if (!text.trim()) return;

    const langPrefix = language.split("-")[0].toLowerCase();

    // Only allow English for now
    if (!SUPPORTED_LANGUAGES.includes(langPrefix)) {
      setShowUnavailable(true);
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    setIsLoading(true);

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.rate = 0.85;
    utterance.pitch = 1;
    utterance.volume = 1;

    const findVoiceForLang = (voices: SpeechSynthesisVoice[], lang: string) => {
      const prefix = lang.split("-")[0];
      const preferred = voices.find(v => 
        v.lang.startsWith(prefix) && (v.name.includes("Premium") || v.name.includes("Enhanced") || v.localService === false)
      );
      return preferred || voices.find(v => v.lang.startsWith(prefix)) || null;
    };

    const setVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const voice = findVoiceForLang(voices, langPrefix);
      if (voice) {
        utterance.voice = voice;
      }
    };

    if (window.speechSynthesis.getVoices().length > 0) {
      setVoice();
    } else {
      window.speechSynthesis.onvoiceschanged = setVoice;
    }

    utterance.onstart = () => {
      setIsLoading(false);
      setIsPlaying(true);
    };
    
    utterance.onend = () => {
      setIsPlaying(false);
    };
    
    utterance.onerror = () => {
      setIsLoading(false);
      setIsPlaying(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  }, []);

  const stop = useCallback(() => {
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  return { speak, stop, isLoading, isPlaying, showUnavailable, setShowUnavailable };
};
