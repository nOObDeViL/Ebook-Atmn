import { GoogleGenAI, Type } from "@google/genai";
import type { Outline } from "../types";

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const outlineSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "A compelling, marketable, and specific eBook title — not generic.",
    },
    description: {
      type: Type.STRING,
      description: "A 2-3 sentence back-cover blurb that hooks the reader.",
    },
    introduction: {
      type: Type.STRING,
      description: "A punchy, 2-paragraph introduction written in first-person storytelling voice.",
    },
    chapters: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
        description: "A vivid, specific chapter title that promises value.",
      },
      description: "An array of 6 to 8 descriptive chapter titles.",
    },
    conclusion: {
      type: Type.STRING,
      description: "A 2-paragraph conclusion that leaves the reader inspired.",
    },
  },
  required: ["title", "description", "introduction", "chapters", "conclusion"],
};

export const generateOutline = async (topic: string): Promise<Outline> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `You are a bestselling author known for writing gripping, human-sounding nonfiction.
Create a comprehensive eBook outline on the topic: "${topic}".

Requirements:
- Title must be punchy and marketable (think bestseller shelf)
- Write as if you personally lived through or deeply researched this topic
- Avoid any academic or robotic tone
- The introduction and conclusion must read like personal narratives, not summaries
- Chapter titles must be vivid and specific, not generic`,
    config: {
      responseMimeType: "application/json",
      responseSchema: outlineSchema,
    },
  });

  const parsed = JSON.parse((response.text ?? '').trim()) as Outline;
  if (!parsed.chapters || parsed.chapters.length < 3) {
    throw new Error("Generated outline has too few chapters.");
  }
  return parsed;
};

const HUMANIZE_SYSTEM = `You are a seasoned human author with decades of experience writing compelling nonfiction.

Your writing rules:
1. Write like you're telling a close friend — warm, direct, conversational
2. Mix short punchy sentences with longer flowing ones for natural rhythm
3. Use contractions freely (don't, you'll, it's, we've, that's)
4. Start some sentences with "And", "But", "So", "Because" — the way real people talk
5. Include rhetorical questions to pull the reader in
6. Use specific, concrete examples and vivid analogies
7. Express occasional personal asides ("Honestly, this surprised me.", "I've seen this go wrong.")
8. Vary paragraph length — some one sentence, some five
9. Avoid passive voice, bureaucratic phrasing, and academic jargon
10. Never use: "delve into", "it's important to note", "in conclusion", "furthermore", "moreover", "in today's world", "a testament to", "it's worth mentioning"`;

export const generateChapterContent = async (
  bookTitle: string,
  chapterTitle: string
): Promise<string> => {
  const prompt = `${HUMANIZE_SYSTEM}

You're writing a chapter for the book "${bookTitle}".
Chapter title: "${chapterTitle}"

Write 600-800 words of riveting, human-sounding content for this chapter.

Guidelines:
- Open with a story, anecdote, or surprising fact that grabs attention in the first 2 sentences
- Build arguments with real-world examples, not abstract theory
- Use natural transitions that feel like conversation, not textbook connectors
- End with a forward-looking hook that makes the reader want to continue
- No markdown, no bullet points, no headers — just flowing paragraphs
- Write as if this is YOUR lived experience or hard-earned knowledge`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-pro",
    contents: prompt,
    config: {
      temperature: 0.9,
    },
  });

  return response.text ?? '';
};

export const humanizeText = async (textToHumanize: string): Promise<string> => {
  const prompt = `${HUMANIZE_SYSTEM}

Completely rewrite the following text so it sounds unmistakably human — like it was written by a real person with genuine emotion and experience. Break up monotonous sentence patterns. Add personality. Make it feel lived-in.

Original text:
"""
${textToHumanize}
"""

Rewrite it now. Same ideas, entirely human voice. No markdown.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-pro",
    contents: prompt,
    config: {
      temperature: 0.95,
    },
  });

  return response.text ?? '';
};

export const generateChapterImage = async (
  chapterTitle: string,
  bookTopic: string
): Promise<string | null> => {
  const prompts = [
    `Cinematic editorial photograph for a chapter titled "${chapterTitle}" from a book about "${bookTopic}". Shot on medium format film, dramatic natural lighting, rich color grading, sharp professional composition, magazine-quality, no text, no watermarks.`,
    `Fine art photograph illustrating "${chapterTitle}" — a visual metaphor for the themes of "${bookTopic}". Studio quality, perfect exposure, emotionally evocative, award-winning photojournalism style, no text.`,
    `Atmospheric conceptual image representing "${chapterTitle}" in the context of "${bookTopic}". Golden hour lighting, shallow depth of field, published book-cover quality, vivid yet tasteful color palette, no text.`,
  ];

  const chosen = prompts[Math.floor(Math.random() * prompts.length)];

  try {
    const response = await ai.models.generateImages({
      model: "imagen-4.0-generate-001",
      prompt: chosen,
      config: {
        numberOfImages: 1,
        outputMimeType: "image/jpeg",
        aspectRatio: "16:9",
      },
    });

    const imgs = response.generatedImages;
    if (imgs && imgs.length > 0) {
      const bytes = imgs[0].image?.imageBytes;
      if (bytes) return `data:image/jpeg;base64,${bytes}`;
    }
    return null;
  } catch (error) {
    console.error("Error generating image:", error);
    return null;
  }
};

export const generateCoverImage = async (
  bookTitle: string,
  bookTopic: string
): Promise<string | null> => {
  const prompt = `Professional book cover photograph for an eBook titled "${bookTitle}" about "${bookTopic}". Portrait orientation, high-resolution, dramatic and compelling visual that stands out in an online bookstore. Rich colors, cinematic quality, emotionally resonant, no text overlays, no watermarks. The image instantly communicates the book's theme.`;

  try {
    const response = await ai.models.generateImages({
      model: "imagen-4.0-generate-001",
      prompt: prompt,
      config: {
        numberOfImages: 1,
        outputMimeType: "image/jpeg",
        aspectRatio: "2:3",
      },
    });

    const imgs = response.generatedImages;
    if (imgs && imgs.length > 0) {
      const bytes = imgs[0].image?.imageBytes;
      if (bytes) return `data:image/jpeg;base64,${bytes}`;
    }
    return null;
  } catch (error) {
    console.error("Error generating cover:", error);
    return null;
  }
};
