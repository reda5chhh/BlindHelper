/**
 * Simple language detection based on character patterns and common words.
 * Returns a language code suitable for expo-speech (e.g., 'en-US', 'fr-FR', 'es-ES', 'de-DE', 'ar-SA')
 */

// Character patterns for different scripts
const ARABIC_PATTERN = /[\u0600-\u06FF\u0750-\u077F]/;
const LATIN_PATTERN = /[a-zA-Z]/;

// Common words for language detection
const LANGUAGE_PATTERNS: { lang: string; words: RegExp[] }[] = [
    {
        lang: 'fr-FR',
        words: [
            /\b(le|la|les|de|du|des|un|une|et|est|que|qui|dans|pour|sur|avec|pas|plus|son|sa|ses|ce|cette|ces|mais|ou|où|ne|en|au|aux|par|tout|tous|toute|toutes|elle|elles|nous|vous|ils|elles|ont|sont|était|être|avoir|fait|faire|dit|dire|comme|alors|aussi|bien|même|encore|donc|ainsi|très|peu|trop|ici|là|maintenant|après|avant|toujours|jamais|rien|quelque|autre|autres|homme|femme|jour|temps|année|fois|vie|monde|main|yeux|chose|part|côté)\b/gi,
        ],
    },
    {
        lang: 'es-ES',
        words: [
            /\b(el|la|los|las|de|del|un|una|unos|unas|y|es|que|en|no|se|lo|por|con|para|su|sus|al|como|más|pero|muy|también|puede|hasta|sin|sobre|entre|cuando|todo|esta|ser|son|hay|fue|sido|tiene|años|bien|así|ya|donde|está|han|esto|porque|nos|le|les|ella|ellos|antes|dos|después|vez|hacer|otro|todos|poco|mucho|quién|desde|ahora|día|tiempo|vida|mundo|año|casa|hombre|cosa|parte|nombre|ciudad|país)\b/gi,
        ],
    },
    {
        lang: 'de-DE',
        words: [
            /\b(der|die|das|den|dem|des|ein|eine|einen|einem|einer|und|ist|sind|war|waren|hat|haben|wird|werden|kann|können|muss|müssen|soll|sollen|nicht|auch|noch|nur|schon|aber|oder|wenn|weil|dass|als|so|wie|nach|bei|mit|von|zu|auf|für|an|um|aus|über|vor|durch|bis|unter|zwischen|seit|während|gegen|ohne|wegen|ich|du|er|sie|es|wir|ihr|Sie|mein|dein|sein|ihr|unser|euer|Ihr|dieser|diese|dieses|jener|jene|jenes|welcher|welche|welches|hier|dort|heute|morgen|gestern|jetzt|immer|nie|oft|manchmal|Jahr|Zeit|Tag|Mensch|Leben|Welt|Land|Stadt|Haus|Mann|Frau|Kind|Hand|Auge|Kopf|Wort|Arbeit|Weg|Fall|Teil|Bild|Problem)\b/gi,
        ],
    },
    {
        lang: 'en-US',
        words: [
            /\b(the|a|an|is|are|was|were|be|been|being|have|has|had|do|does|did|will|would|could|should|may|might|must|shall|can|need|dare|ought|used|to|of|in|for|on|with|at|by|from|as|into|through|during|before|after|above|below|between|under|again|further|then|once|here|there|when|where|why|how|all|each|every|both|few|more|most|other|some|such|no|not|only|own|same|so|than|too|very|just|also|now|about|after|again|against|because|but|if|or|because|until|while|although|though|even|still|already|yet|ever|never|always|often|sometimes|usually|always|I|you|he|she|it|we|they|my|your|his|her|its|our|their|this|that|these|those|what|which|who|whom|whose|time|year|people|way|day|man|woman|child|world|life|hand|part|place|case|week|company|system|program|question|work|government|number|night|point|home|water|room|mother|area|money|story|fact|month|lot|right|study|book|eye|job|word|business|issue|side|kind|head|house|service|friend|father|power|hour|game|line|end|member|law|car|city|community|name|president|team|minute|idea|kid|body|information|back|parent|face|others|level|office|door|health|person|art|war|history|party|result|change|morning|reason|research|girl|guy|moment|air|teacher|force|education)\b/gi,
        ],
    },
];

/**
 * Detects the language of the given text
 * @param text The text to analyze
 * @returns Language code (e.g., 'en-US', 'fr-FR', 'es-ES', 'de-DE', 'ar-SA')
 */
export function detectLanguage(text: string): string {
    if (!text || text.trim().length === 0) {
        return 'en-US'; // Default to English
    }

    // Check for Arabic script
    const arabicMatches = text.match(ARABIC_PATTERN);
    if (arabicMatches && arabicMatches.length > text.length * 0.1) {
        return 'ar-SA';
    }

    // Check for Latin script languages using common words
    const scores: Record<string, number> = {};

    for (const pattern of LANGUAGE_PATTERNS) {
        let matchCount = 0;
        for (const wordPattern of pattern.words) {
            const matches = text.match(wordPattern);
            if (matches) {
                matchCount += matches.length;
            }
        }
        scores[pattern.lang] = matchCount;
    }

    // Find the language with the highest score
    let bestLang = 'en-US';
    let bestScore = 0;

    for (const [lang, score] of Object.entries(scores)) {
        if (score > bestScore) {
            bestScore = score;
            bestLang = lang;
        }
    }

    // Require a minimum score to be confident
    if (bestScore < 3) {
        return 'en-US'; // Default to English if not confident
    }

    return bestLang;
}

/**
 * Gets a human-readable language name
 */
export function getLanguageName(langCode: string): string {
    const names: Record<string, string> = {
        'en-US': 'English',
        'fr-FR': 'French',
        'es-ES': 'Spanish',
        'de-DE': 'German',
        'ar-SA': 'Arabic',
    };
    return names[langCode] || 'English';
}
