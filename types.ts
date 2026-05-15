export interface Chapter {
  title: string;
  content: string;
  image: string | null;
  isRegenerating: boolean;
  isHumanizing: boolean;
  isGeneratingImage: boolean;
}

export interface Book {
  title: string;
  author: string;
  language: string;
  description: string;
  coverImage: string | null;
  introduction: Chapter;
  chapters: Chapter[];
  conclusion: Chapter;
}

export interface Outline {
  title: string;
  introduction: string;
  chapters: string[];
  conclusion: string;
  description: string;
}

export interface ProgressUpdate {
  message: string;
  percentage: number;
}

export type ExportFormat = 'epub' | 'kindle';
