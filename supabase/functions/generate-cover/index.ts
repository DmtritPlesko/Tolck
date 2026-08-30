import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const generateCoverSchema = z.object({
  language: z.string().min(2).max(10),
  languageName: z.string().min(2).max(100),
  topic: z.string().min(1).max(500),
  words: z.array(z.object({
    word: z.string().max(200),
  })).max(100).optional(),
});

serve(async (req) => {
  if (req.method === "OPTIONS") {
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
    const rateLimitResponse = await checkRateLimit(user.id, "generate-cover", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    // Parse and validate input
    const rawBody = await req.json();
    
    const validationResult = generateCoverSchema.safeParse(rawBody);
    if (!validationResult.success) {
      console.log("Validation error:", validationResult.error.errors);
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { language, languageName, topic, words } = validationResult.data;
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Create a sample of words for context - with content filtering
    const rawWordSamples = words?.slice(0, 10).map((w) => w.word) || [];
    const filteredWords = filterInappropriateContent(rawWordSamples);
    const wordSamples = filteredWords.join(", ");

    // Check if topic needs filtering
    const safeTopic = filterTopicContent(topic);

    // Build prompt for image generation with safety guidelines
    const prompt = buildImagePrompt(language, languageName, safeTopic, wordSamples);
    
    console.log("Generating cover for language:", languageName, "topic:", safeTopic);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded, please try again later" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required" }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!imageUrl) {
      throw new Error("No image generated");
    }

    return new Response(
      JSON.stringify({ imageUrl }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating cover:", error);
    return new Response(
      JSON.stringify({ error: "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// Content moderation - filter inappropriate words for children's platform
function filterInappropriateContent(words: string[]): string[] {
  // List of inappropriate terms and patterns (expanded list)
  const inappropriatePatterns = [
    // Violence
    /убий|убив|смерт|труп|кров|оруж|нож|пист|винтов|бомб|взрыв|война|атак|terror|kill|death|murder|blood|weapon|gun|bomb|war/i,
    // Adult content
    /секс|порн|эрот|голы|интим|xxx|sex|porn|nude|erotic|adult/i,
    // Drugs and alcohol
    /наркот|героин|кокаин|марих|алког|водк|пьян|drug|heroin|cocaine|weed|alcohol|drunk/i,
    // Profanity (common patterns)
    /блят|хуй|пизд|ебат|сук|fuck|shit|damn|bitch|ass/i,
    // Hate/discrimination
    /нацис|расис|nazi|racist|hate/i,
    // Gambling
    /казин|ставк|casino|gambl|bet/i,
  ];
  
  return words.filter(word => {
    const lowerWord = word.toLowerCase();
    return !inappropriatePatterns.some(pattern => pattern.test(lowerWord));
  });
}

// Filter topic/description for inappropriate content
function filterTopicContent(topic: string): string {
  if (!topic) return "изучение языка";
  
  const inappropriatePatterns = [
    /убий|убив|смерт|труп|кров|оруж|секс|порн|эрот|голы|интим|наркот|алког|водк|блят|хуй|пизд|ебат|нацис|расис|казин/i,
    /kill|death|murder|blood|weapon|gun|sex|porn|nude|drug|alcohol|fuck|shit|nazi|racist|casino|gambl/i,
  ];
  
  const hasInappropriate = inappropriatePatterns.some(pattern => pattern.test(topic.toLowerCase()));
  
  if (hasInappropriate) {
    // Return a safe neutral topic
    return "общее изучение языка";
  }
  
  return topic;
}

function buildImagePrompt(language: string, languageName: string, topic: string, wordSamples: string): string {
  // Map languages to cultural elements
  const culturalContext = getCulturalContext(language, languageName);
  
  // Build the base prompt with platform style
  const styleGuide = `
CRITICAL REQUIREMENT - ASPECT RATIO: Generate a perfectly SQUARE 1:1 image.
Dimensions should be exactly 1024x1024 pixels.
The image MUST be square format.

COMPOSITION - SAFE AREA: All key elements (characters, objects, details) must be placed within the central 70% of the image. 
Avoid any important details near the edges or corners — the image will be displayed in a square container that may slightly crop edges.
Center the main subject. Do not place text, characters, or focal objects touching any border.

Style: Modern, colorful, semi-realistic 3D illustration with vibrant colors (blue, yellow, orange, green palette). 
Background should fill the ENTIRE frame edge-to-edge with no empty space or borders.
The image should look like a professional educational app cover for a language learning platform.

IMPORTANT - SUBJECT MATTER: Do NOT always put people or characters in the image. 
Only include people when the topic naturally involves human interaction (e.g. greetings, restaurant, family, professions).
If the topic is about objects, animals, nature, food, abstract concepts, places, or things — illustrate THOSE directly without adding people.
Choose the most visually representative subject for the topic and words.

FORMAT: 1:1 square (1024x1024).
NO text, NO letters, NO words, NO writing in the image.
Composition: Fill the entire canvas. Main subject centered with supporting elements spreading outward but staying within safe margins.
`;

  let themeDescription = "";
  
  // Determine if topic is generic or specific
  const genericTopics = ["базовые слова", "приветствия", "основы", "начальный уровень", "общие слова", "basic words"];
  const isGenericTopic = genericTopics.some(t => topic.toLowerCase().includes(t));
  
  if (isGenericTopic) {
    // Focus on cultural identity when topic is generic
    themeDescription = `
Scene: ${culturalContext.genericScene}
Cultural elements: ${culturalContext.culturalElements}
`;
  } else {
    // Combine topic with cultural context — don't force people
    themeDescription = `
Theme: "${topic}" in ${languageName} cultural context
Cultural hints: ${culturalContext.culturalElements}
${culturalContext.flag ? `Flag hint: ${culturalContext.flag} flag subtly in corner` : ""}
Depict the topic directly — if it's about objects, food, places, animals, or abstract concepts, illustrate them. Only add people if the topic naturally involves human interaction.
`;
  }

  // Add word context if available
  const wordContext = wordSamples ? `
Words in course (for context, don't write them): ${wordSamples}
` : "";

  return `Generate a colorful educational course cover illustration.

${styleGuide}

${themeDescription}

${wordContext}

Create a warm, inviting image that represents ${languageName} language learning with the theme of "${topic}".
Focus on depicting the subject matter directly — objects, places, concepts, or situations that match the topic and words. Only include people if the topic naturally involves them.`;
}

function getCulturalContext(languageCode: string, languageName: string): {
  culturalElements: string;
  genericScene: string;
  characterDescription: string;
  flag?: string;
} {
  const languageMap: Record<string, ReturnType<typeof getCulturalContext>> = {
    // Turkic languages
    "crh": {
      culturalElements: "Crimean Tatar patterns, traditional embroidery motifs, mountain and sea landscape",
      genericScene: "Two friendly people in traditional Crimean Tatar clothing greeting each other near a beautiful coastline with mountains",
      characterDescription: "Characters wearing traditional Crimean Tatar fez hats and embroidered vests, warm and welcoming expressions",
    },
    "tt": {
      culturalElements: "Tatar traditional patterns, Kazan architecture, traditional ornaments",
      genericScene: "Friendly characters in Tatar traditional dress near beautiful mosque architecture",
      characterDescription: "Characters wearing tubeteika hats and colorful traditional clothing",
    },
    "ba": {
      culturalElements: "Bashkir patterns, Ural mountains, honey and nature themes",
      genericScene: "Characters in Bashkir traditional clothing in a beautiful mountain meadow",
      characterDescription: "Characters in colorful Bashkir national costumes with traditional headwear",
    },
    "kk": {
      culturalElements: "Kazakh patterns, yurt, steppe, traditional ornaments",
      genericScene: "Characters near a yurt in the beautiful Kazakh steppe",
      characterDescription: "Characters in Kazakh traditional clothing with distinctive hats",
      flag: "Kazakhstan",
    },
    "ky": {
      culturalElements: "Kyrgyz patterns, mountains, felt crafts, eagle",
      genericScene: "Characters in traditional Kyrgyz dress with mountain backdrop",
      characterDescription: "Characters wearing ak-kalpak hats and traditional robes",
      flag: "Kyrgyzstan",
    },
    "uz": {
      culturalElements: "Uzbek patterns, Samarkand architecture, blue tiles",
      genericScene: "Characters near beautiful Islamic architecture with blue tiles",
      characterDescription: "Characters in colorful Uzbek traditional clothing with doppi hats",
      flag: "Uzbekistan",
    },
    "az": {
      culturalElements: "Azerbaijani patterns, Maiden Tower, fire elements",
      genericScene: "Characters in traditional Azerbaijani dress with architectural elements",
      characterDescription: "Characters in colorful national costumes",
      flag: "Azerbaijan",
    },
    "tr": {
      culturalElements: "Turkish patterns, tulips, tea culture",
      genericScene: "Characters sharing tea in a cozy Turkish setting",
      characterDescription: "Friendly characters in modern Turkish setting with traditional elements",
      flag: "Turkey",
    },
    
    // Finno-Ugric languages
    "fi": {
      culturalElements: "Finnish design, forests, lakes, northern lights, saunas",
      genericScene: "Characters in a beautiful Finnish forest with a lake",
      characterDescription: "Characters in modern Finnish clothing with cozy Nordic style",
      flag: "Finland",
    },
    "et": {
      culturalElements: "Estonian patterns, Baltic sea, folk traditions",
      genericScene: "Characters in traditional Estonian setting with forest and sea",
      characterDescription: "Characters in Estonian folk costume with striped patterns",
      flag: "Estonia",
    },
    "hu": {
      culturalElements: "Hungarian embroidery, paprika, folk art",
      genericScene: "Characters in colorful Hungarian traditional setting",
      characterDescription: "Characters in Hungarian folk costume with floral embroidery",
      flag: "Hungary",
    },
    "udm": {
      culturalElements: "Udmurt patterns, red and black colors, forest",
      genericScene: "Characters in Udmurt traditional dress in a birch forest",
      characterDescription: "Characters wearing distinctive Udmurt headwear with red patterns",
    },
    "mhr": {
      culturalElements: "Mari patterns, white and red colors, nature spirits",
      genericScene: "Characters in Mari traditional clothing in a sacred grove",
      characterDescription: "Characters in white Mari costumes with red embroidery",
    },
    "komi": {
      culturalElements: "Komi patterns, northern forest, reindeer",
      genericScene: "Characters in Komi traditional dress in northern forest",
      characterDescription: "Characters in Komi fur clothing with geometric patterns",
    },
    
    // Mongolian languages
    "mn": {
      culturalElements: "Mongolian patterns, steppe, horses, ger (yurt)",
      genericScene: "Characters near a traditional Mongolian ger with horses",
      characterDescription: "Characters in Mongolian deel robes with distinctive hats",
      flag: "Mongolia",
    },
    "bua": {
      culturalElements: "Buryat patterns, Lake Baikal, Buddhist elements",
      genericScene: "Characters in Buryat traditional dress near Lake Baikal",
      characterDescription: "Characters in colorful Buryat national costume",
    },
    "xal": {
      culturalElements: "Kalmyk patterns, steppe, Buddhist temples",
      genericScene: "Characters in Kalmyk traditional dress with temple background",
      characterDescription: "Characters in Kalmyk national costume with distinctive headwear",
    },
    
    // Caucasian languages
    "ka": {
      culturalElements: "Georgian patterns, mountains, wine culture, churches",
      genericScene: "Characters in traditional Georgian dress with mountain backdrop",
      characterDescription: "Characters in chokha robes with distinctive belts",
      flag: "Georgia",
    },
    "hy": {
      culturalElements: "Armenian patterns, Mount Ararat, pomegranates, churches",
      genericScene: "Characters in Armenian traditional dress with mountain view",
      characterDescription: "Characters in Armenian folk costume with intricate embroidery",
      flag: "Armenia",
    },
    "ce": {
      culturalElements: "Chechen patterns, mountains, towers, traditional crafts",
      genericScene: "Characters in Chechen traditional dress with mountain towers",
      characterDescription: "Characters in Caucasian clothing with papakha hats",
    },
    "av": {
      culturalElements: "Avar patterns, Dagestan mountains, traditional crafts",
      genericScene: "Characters in Avar traditional dress in mountain village",
      characterDescription: "Characters in Dagestani national costume",
    },
    
    // Northern peoples
    "yrk": {
      culturalElements: "Nenets patterns, tundra, reindeer, chum (tent)",
      genericScene: "Characters in Nenets fur clothing near reindeer in tundra",
      characterDescription: "Characters in malitsa fur clothing with traditional patterns",
    },
    "kca": {
      culturalElements: "Khanty patterns, taiga, fish, traditional crafts",
      genericScene: "Characters in Khanty traditional dress in taiga setting",
      characterDescription: "Characters in fur clothing with beaded decorations",
    },
    "mns": {
      culturalElements: "Mansi patterns, Ural rivers, fishing, forest spirits",
      genericScene: "Characters in Mansi traditional dress near a river",
      characterDescription: "Characters in traditional Mansi clothing with ornaments",
    },
    "evn": {
      culturalElements: "Evenki patterns, taiga, reindeer, shamanic elements",
      genericScene: "Characters in Evenki traditional dress with reindeer",
      characterDescription: "Characters in decorated Evenki clothing",
    },
    "ckt": {
      culturalElements: "Chukchi patterns, Arctic, sea mammals, yaranga",
      genericScene: "Characters in Chukchi traditional dress in Arctic setting",
      characterDescription: "Characters in warm Chukchi fur clothing",
    },
    
    // European languages
    "en": {
      culturalElements: "British elements, tea culture, red phone boxes",
      genericScene: "Characters in a cozy English setting with iconic elements",
      characterDescription: "Friendly characters in casual modern clothing",
      flag: "United Kingdom",
    },
    "de": {
      culturalElements: "German elements, forests, castles, precision",
      genericScene: "Characters in a German town with half-timbered houses",
      characterDescription: "Characters in casual European clothing",
      flag: "Germany",
    },
    "fr": {
      culturalElements: "French elements, cafes, art, romance",
      genericScene: "Characters at a charming French café",
      characterDescription: "Characters in stylish French casual wear",
      flag: "France",
    },
    "es": {
      culturalElements: "Spanish elements, sunshine, architecture",
      genericScene: "Characters in a sunny Spanish plaza",
      characterDescription: "Characters in colorful casual clothing",
      flag: "Spain",
    },
    "it": {
      culturalElements: "Italian elements, architecture, food culture",
      genericScene: "Characters in an Italian piazza",
      characterDescription: "Characters in stylish Italian casual wear",
      flag: "Italy",
    },
    "pt": {
      culturalElements: "Portuguese elements, tiles, ocean",
      genericScene: "Characters near Portuguese azulejo tiles and ocean",
      characterDescription: "Characters in casual coastal clothing",
      flag: "Portugal",
    },
    
    // Asian languages
    "zh": {
      culturalElements: "Chinese elements, red lanterns, traditional architecture",
      genericScene: "Characters near Chinese temple with lanterns",
      characterDescription: "Characters in modern Chinese setting with traditional elements",
      flag: "China",
    },
    "ja": {
      culturalElements: "Japanese elements, cherry blossoms, temples",
      genericScene: "Characters near cherry blossoms with temple",
      characterDescription: "Characters in modern Japanese casual style",
      flag: "Japan",
    },
    "ko": {
      culturalElements: "Korean elements, hanbok patterns, traditional architecture",
      genericScene: "Characters near Korean palace with traditional elements",
      characterDescription: "Characters in modern Korean style",
      flag: "South Korea",
    },
    
    // Slavic languages
    "ru": {
      culturalElements: "Russian patterns, birch trees, traditional architecture",
      genericScene: "Characters in Russian setting with birch trees",
      characterDescription: "Characters in casual modern clothing with Russian elements",
      flag: "Russia",
    },
    "uk": {
      culturalElements: "Ukrainian vyshyvanka patterns, sunflowers, traditional crafts",
      genericScene: "Characters in Ukrainian traditional dress in sunflower field",
      characterDescription: "Characters wearing vyshyvanka embroidered shirts",
      flag: "Ukraine",
    },
    "be": {
      culturalElements: "Belarusian patterns, forests, storks",
      genericScene: "Characters in Belarusian traditional dress in forest setting",
      characterDescription: "Characters in traditional Belarusian clothing",
      flag: "Belarus",
    },
    "pl": {
      culturalElements: "Polish patterns, folk art, historical architecture",
      genericScene: "Characters in Polish folk costume in town square",
      characterDescription: "Characters in colorful Polish folk dress",
      flag: "Poland",
    },
    "cs": {
      culturalElements: "Czech elements, Prague architecture, folk traditions",
      genericScene: "Characters near beautiful Czech architecture",
      characterDescription: "Characters in casual European style",
      flag: "Czech Republic",
    },
    "sr": {
      culturalElements: "Serbian patterns, monasteries, traditional crafts",
      genericScene: "Characters in Serbian traditional dress",
      characterDescription: "Characters in Serbian folk costume",
      flag: "Serbia",
    },
    "bg": {
      culturalElements: "Bulgarian rose patterns, traditional dances",
      genericScene: "Characters in Bulgarian traditional dress with roses",
      characterDescription: "Characters in colorful Bulgarian folk costume",
      flag: "Bulgaria",
    },
  };

  // Return specific cultural context or generate a generic one
  const context = languageMap[languageCode.toLowerCase()];
  
  if (context) {
    return context;
  }

  // Generic fallback for languages not in the map
  return {
    culturalElements: `Traditional ${languageName} cultural patterns and symbols`,
    genericScene: `Friendly characters representing ${languageName} culture in a welcoming setting`,
    characterDescription: `Characters in clothing appropriate for ${languageName} cultural context`,
  };
}
