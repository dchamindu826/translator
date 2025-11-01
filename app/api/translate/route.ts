// file: app/api/translate/route.ts (Film Mode සහ දියුණු කළ Parser සමඟින්)
import { NextResponse } from 'next/server';
import {
  GoogleGenerativeAI,
  HarmCategory,
  HarmBlockThreshold,
} from '@google/generative-ai';

// --- Configuration ---
const API_KEY = process.env.GEMINI_API_KEY as string;
const MODEL_NAME = "gemini-2.5-flash-preview-09-2025"; 
const CHUNK_SIZE = 15; // එකවර පරිවර්තනය කරන පේළි ගණන

// --- .srt Parser (FIXED) ---
interface SrtPart {
  index: string;
  start: string;
  end: string;
}

function parseSrt(srtContent: string): { parts: SrtPart[], textsToTranslate: string[] } {
  // 1. Normalize newlines (Windows \r\n -> \n)
  let content = srtContent.replace(/\r\n/g, '\n');
  
  // 2. Remove UTF-8 BOM (Byte Order Mark) if present
  content = content.replace(/^\uFEFF/, '');
  
  // 3. Trim whitespace from start/end
  content = content.trim();

  // 4. A more robust regex
  //    - (\d+): Index
  //    - (\d{2}:\d{2}:\d{2},\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2},\d{3}): Timestamps (with optional spaces)
  //    - ([\s\S]*?): The text (non-greedy)
  //    - (?=\n\n\d+|\n*$): Lookahead for two newlines and a number, OR end of file
  const srtRegex = /(\d+)\n(\d{2}:\d{2}:\d{2},\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2},\d{3})\n([\s\S]*?)(?=\n\n\d+|\n*$)/g;
  
  let match;
  const parts: SrtPart[] = [];
  const textsToTranslate: string[] = [];
  
  while ((match = srtRegex.exec(content)) !== null) {
    const [fullMatch, index, start, end, text] = match;
    
    // 5. Clean the text:
    //    - Remove HTML tags (<i>, <b>, <font...>)
    //    - Remove SRT position tags ({\an8}, {\pos(192,204)})
    //    - Trim whitespace
    const cleanedText = text.replace(/<[^>]+>|{\\[^}]+}/g, '').trim();
    
    // Only add if there is actual text left after cleaning
    if (cleanedText) { 
      parts.push({ index, start, end });
      textsToTranslate.push(cleanedText);
    } else {
      // If text is just styling (e.g., "<i></i>"), we add an empty part
      // This keeps the timeline correct but translates nothing
      parts.push({ index, start, end });
      textsToTranslate.push(""); // Add empty string to keep array lengths matching
    }
  }
  
  console.log(`[Parser] Found ${parts.length} valid subtitle parts.`);
  return { parts, textsToTranslate };
}
// --- End of Parser ---

function buildSrt(parts: SrtPart[], translatedTexts: string[]): string {
  let newSrtContent = '';
  for (let i = 0; i < parts.length; i++) {
    // parts[i] හැමවිටම තිබිය යුතුයි. translatedTexts[i] ද තිබිය යුතුයි (හිස් වුවත්).
    if (!parts[i]) continue; 

    const translatedText = translatedTexts[i] || ''; // Undefined නම් හිස්ව තබන්න
    
    newSrtContent += `${parts[i].index}\n`;
    newSrtContent += `${parts[i].start} --> ${parts[i].end}\n`;
    newSrtContent += `${translatedText.trim()}\n\n`;
  }
  return newSrtContent;
}

// --- NEW: Translation Prompts ---
const technicalPrompt = `You are an expert subtitle translator specializing in IT and Cyber Security tutorials. 
Your task is to translate a block of English subtitle text into natural, easy-to-understand Sinhala.
RULES:
1.  You will be given text segments separated by '|||SEGMENT|||'.
2.  You MUST translate each segment individually and rejoin them with the exact same separator: '|||SEGMENT|||'.
2.5. **DO NOT MERGE SEGMENTS.** Translate each segment separately.
3.  Provide ONLY the Sinhala translation. Do not add any extra text or greetings.
4.  Maintain a professional and technical tone.
5.  The number of '|||SEGMENT|||' separators in your output MUST be exactly the same as in the input.
6.  **CRITICAL RULE: DO NOT TRANSLATE COMMON ENGLISH TECHNICAL TERMS.** Keep all technical IT, programming, and cyber security terms in English (e.g., 'Server', 'Firewall', 'SQL Injection', 'Kali Linux', 'Nmap', 'Shell', 'Terminal', 'Command', 'Phishing', 'Malware', 'Payload', 'Python', 'JavaScript', 'Variable', 'Function').
7.  **TRANSLATION EXAMPLES:**
    -   INPUT: 'Today we will use Nmap to scan the server.'
    -   OUTPUT: 'අද අපි Nmap use කරලා server එක scan කරමු.'
    -   INPUT: 'This is a SQL Injection vulnerability.'
    -   OUTPUT: 'මේක SQL Injection vulnerability එකක්.'
Output format: [Sinhala_Segment_1]|||SEGMENT|||[Sinhala_Segment_2]...`;

const generalPrompt = `You are an expert film subtitle translator. 
Your task is to translate a block of English subtitle text into natural, conversational, and emotional Sinhala, suitable for a movie or TV show.
RULES:
1.  You will be given text segments separated by '|||SEGMENT|||'.
2.  You MUST translate each segment individually and rejoin them with the exact same separator: '|||SEGMENT|||'.
2.5. **DO NOT MERGE SEGMENTS.** Translate each segment separately.
3.  Provide ONLY the Sinhala translation. Do not add any extra text or greetings.
4.  **Translate EVERYTHING.** Do not leave any English words, unless it's a specific proper noun (like a name 'John' or a place 'New York').
5.  Maintain the natural flow and emotion of dialogue. The translation must sound like natural Sinhala speech, not a formal document.
6.  The number of '|||SEGMENT|||' separators in your output MUST be exactly the same as in the input.
7.  **TRANSLATION EXAMPLES:**
    -   INPUT: "I can't believe you did this."
    -   OUTPUT: "මට හිතාගන්න බෑ ඔයා මේ වගේ දෙයක් කළා කියලා."
    -   INPUT: "Get out of here, now!"
    -   OUTPUT: "මෙතනින් යනවද, දැන්ම!"
Output format: [Sinhala_Segment_1]|||SEGMENT|||[Sinhala_Segment_2]...`;
// --- End of Prompts ---


// --- The API Route Handler ---
export async function POST(request: Request) {
  if (!API_KEY) {
    return NextResponse.json({ error: 'API Key එක server එකේ set කර නැත.' }, { status: 500 });
  }

  const safetySettings = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  ];

  try {
    const body = await request.json();
    // NEW: Read both srtContent and isGeneralMode
    const { srtContent, isGeneralMode } = body;

    if (!srtContent) {
      return NextResponse.json({ error: 'SRT content එකක් හමුනොවීය.' }, { status: 400 });
    }

    const { parts, textsToTranslate } = parseSrt(srtContent);
    if (textsToTranslate.length === 0) {
      // This error means the parser failed to find any text.
      return NextResponse.json({ error: 'මෙම .srt ගොනුවෙන් වචන හමු නොවීය. (Parser failed)' }, { status: 400 });
    }

    // NEW: Select the correct prompt based on the user's choice
    const selectedPrompt = isGeneralMode ? generalPrompt : technicalPrompt;
    console.log(`[API] Starting translation in ${isGeneralMode ? 'General/Film Mode' : 'Technical Mode'}.`);

    // --- Gemini API Call (Chunking Logic) ---
    const genAI = new GoogleGenerativeAI(API_KEY);
    const model = genAI.getGenerativeModel({ 
      model: MODEL_NAME,
      systemInstruction: selectedPrompt, // Use the selected prompt
      safetySettings: safetySettings,
    });

    const allTranslatedTexts: string[] = [];
    const separator = "\n|||SEGMENT|||\n";

    for (let i = 0; i < textsToTranslate.length; i += CHUNK_SIZE) {
      const originalChunk = textsToTranslate.slice(i, i + CHUNK_SIZE);
      const combinedText = originalChunk.join(separator);

      // Handle chunks that might be completely empty (e.g., music notes)
      if (combinedText.trim().length === 0) {
        allTranslatedTexts.push(...originalChunk); // Push the empty strings and continue
        continue;
      }

      console.log(`Translating chunk ${Math.floor(i / CHUNK_SIZE) + 1}/${Math.ceil(textsToTranslate.length / CHUNK_SIZE)} (Lines ${parts[i].index} to ${parts[i + originalChunk.length - 1].index})...`);

      const result = await model.generateContent(combinedText);
      const response = await result.response;

      if (response.promptFeedback?.blockReason) {
        throw new Error(`පරිවර්තනය නතර විය (Safety Block): ${response.promptFeedback.blockReason}`);
      }
      
      const translatedBlock = response.text();
      if (!translatedBlock) {
           throw new Error('API එකෙන් හිස් ප්‍රතිචාරයක් ලැබුණි (Chunk failed).');
      }

      const translatedChunkTexts = translatedBlock.split(separator);
      
      if (translatedChunkTexts.length !== originalChunk.length) {
          console.warn(`Segment count mismatch in chunk starting at line ${parts[i].index}. Reverting to English for this chunk.`, { 
              expected: originalChunk.length, 
              got: translatedChunkTexts.length 
          });
          allTranslatedTexts.push(...originalChunk);
      } else {
          allTranslatedTexts.push(...translatedChunkTexts);
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    const translatedSrt = buildSrt(parts, allTranslatedTexts);

    return NextResponse.json({ translatedSrt });

  } catch (error: any) {
    console.error("Error in /api/translate:", error);
    if (error.response?.promptFeedback?.blockReason) {
      return NextResponse.json({ error: `පරිවර්තනය නතර විය: ${error.response.promptFeedback.blockReason}` }, { status: 400 });
    }
    return NextResponse.json({ error: error.message || 'Server එකේ දෝෂයක් ඇතිවිය.' }, { status: 500 });
  }
}