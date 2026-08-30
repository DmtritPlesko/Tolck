import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const ttsSchema = z.object({
  text: z.string().min(1, "Text is required").max(1000, "Text too long (max 1000 characters)"),
  language: z.string().max(10).optional().default("en"),
});

// Linguistic proximity fallback: unsupported → closest supported language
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

// Voice mapping — pick voices that sound most natural for each language
const VOICE_MAP: Record<string, string> = {
  "ru": "onwK4e9ZLuTAKqWW03F9", // Daniel
  "en": "EXAVITQu4vr4xnSDxMaL", // Sarah
  "de": "JBFqnCBsd6RMkjVDRZzb", // George
  "fr": "XrExE9yKIg1WjnnlVkGX", // Matilda
  "es": "pFZP5JQG7iQjIQuC4Bku", // Lily
  "it": "cgSgspJ2msm6clMCkdW9", // Jessica
  "pt": "pFZP5JQG7iQjIQuC4Bku", // Lily
  "pl": "onwK4e9ZLuTAKqWW03F9", // Daniel
  "uk": "onwK4e9ZLuTAKqWW03F9", // Daniel
  "tr": "cjVigY5qzO86Huf0OWal", // Eric
  "ar": "cjVigY5qzO86Huf0OWal", // Eric
  "hi": "cjVigY5qzO86Huf0OWal", // Eric
  "zh": "Xb7hH8MSUJpSbSDYk0k2", // Alice
  "ja": "Xb7hH8MSUJpSbSDYk0k2", // Alice
  "ko": "Xb7hH8MSUJpSbSDYk0k2", // Alice
  "nl": "JBFqnCBsd6RMkjVDRZzb", // George
  "sv": "JBFqnCBsd6RMkjVDRZzb", // George
  "default": "EXAVITQu4vr4xnSDxMaL", // Sarah
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Rate limiting
    const rateLimitResponse = await checkRateLimit(user.id, "text-to-speech", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    // Parse and validate input
    const rawBody = await req.json();
    
    const validationResult = ttsSchema.safeParse(rawBody);
    if (!validationResult.success) {
      console.log("Validation error:", validationResult.error.errors);
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { text, language } = validationResult.data;

    const ELEVENLABS_API_KEY = Deno.env.get('ELEVENLABS_API_KEY');
    
    if (!ELEVENLABS_API_KEY) {
      console.error('ELEVENLABS_API_KEY is not configured');
      throw new Error('TTS service not configured');
    }

    const langPrefix = language.split('-')[0].toLowerCase();
    let resolvedLang = langPrefix;
    let voiceId = VOICE_MAP[langPrefix];
    
    if (!voiceId && LANGUAGE_FALLBACK[langPrefix]) {
      resolvedLang = LANGUAGE_FALLBACK[langPrefix];
      voiceId = VOICE_MAP[resolvedLang];
      console.log(`Language fallback: ${langPrefix} → ${resolvedLang}`);
    }
    
    if (!voiceId) {
      resolvedLang = "default";
      voiceId = VOICE_MAP["default"];
      console.log(`No fallback found for ${langPrefix}, using default (English)`);
    }

    console.log(`Generating speech for text length: ${text.length} in language: ${language}, voice: ${voiceId}`);

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.65,        // Higher stability for clearer pronunciation
            similarity_boost: 0.8,  // Strong voice match
            style: 0.15,            // Minimal style for neutral academic tone
            use_speaker_boost: true,
            speed: 0.85,            // Slower for language learners
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs API error:', response.status, errorText);
      throw new Error(`TTS API error: ${response.status}`);
    }

    const audioBuffer = await response.arrayBuffer();
    console.log(`Generated audio: ${audioBuffer.byteLength} bytes`);

    return new Response(audioBuffer, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'audio/mpeg',
      },
    });
  } catch (error) {
    console.error('TTS Error:', error);
    return new Response(
      JSON.stringify({ error: "TTS service error" }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
