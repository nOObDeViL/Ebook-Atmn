import React, { useState, useCallback } from 'react';
import { Header } from './components/Header';
import { TopicForm } from './components/TopicForm';
import { ProgressBar } from './components/ProgressBar';
import { PreviewPane } from './components/PreviewPane';
import type { Book, ProgressUpdate } from './types';
import {
  generateOutline,
  generateChapterContent,
  humanizeText,
  generateChapterImage,
  generateCoverImage,
} from './services/geminiService';

const App: React.FC = () => {
  const [topic, setTopic] = useState<string>('');
  const [book, setBook] = useState<Book | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [progress, setProgress] = useState<ProgressUpdate>({ message: '', percentage: 0 });
  const [error, setError] = useState<string | null>(null);

  const handleProgress = useCallback((update: ProgressUpdate) => {
    setProgress(update);
  }, []);

  const handleGenerateBook = async (topicInput: string, author: string) => {
    if (!topicInput.trim()) { setError('Please enter a topic.'); return; }
    setIsLoading(true);
    setError(null);
    setBook(null);
    setTopic(topicInput);

    try {
      handleProgress({ message: 'Crafting your book outline…', percentage: 5 });
      const outline = await generateOutline(topicInput);

      const initialBook: Book = {
        title: outline.title,
        author: author || 'AI eBook Creator',
        language: 'en',
        description: outline.description || '',
        coverImage: null,
        introduction: { title: 'Introduction', content: outline.introduction, image: null, isGeneratingImage: false, isHumanizing: false, isRegenerating: false },
        chapters: outline.chapters.map(title => ({ title, content: '', image: null, isGeneratingImage: false, isHumanizing: false, isRegenerating: false })),
        conclusion: { title: 'Conclusion', content: outline.conclusion, image: null, isGeneratingImage: false, isHumanizing: false, isRegenerating: false },
      };
      setBook(initialBook);

      const totalSteps = 2 + initialBook.chapters.length * 2 + 1;
      let step = 1;

      handleProgress({ message: 'Generating book cover…', percentage: (step / totalSteps) * 100 });
      const cover = await generateCoverImage(outline.title, topicInput);
      setBook(prev => prev ? { ...prev, coverImage: cover } : null);
      step++;

      handleProgress({ message: 'Writing introduction…', percentage: (step / totalSteps) * 100 });
      const introContent = await generateChapterContent(outline.title, 'Introduction');
      setBook(prev => prev ? { ...prev, introduction: { ...prev.introduction, content: introContent } } : null);
      step++;

      for (let i = 0; i < initialBook.chapters.length; i++) {
        const chapterTitle = initialBook.chapters[i].title;
        handleProgress({ message: `Writing Chapter ${i + 1}: ${chapterTitle}…`, percentage: (step / totalSteps) * 100 });
        const chapterContent = await generateChapterContent(outline.title, chapterTitle);
        setBook(prev => {
          if (!prev) return null;
          const updated = [...prev.chapters];
          updated[i] = { ...updated[i], content: chapterContent };
          return { ...prev, chapters: updated };
        });
        step++;

        handleProgress({ message: `Generating image for Chapter ${i + 1}…`, percentage: (step / totalSteps) * 100 });
        const img = await generateChapterImage(chapterTitle, topicInput);
        setBook(prev => {
          if (!prev) return null;
          const updated = [...prev.chapters];
          updated[i] = { ...updated[i], image: img };
          return { ...prev, chapters: updated };
        });
        step++;
      }

      handleProgress({ message: 'Writing conclusion…', percentage: (step / totalSteps) * 100 });
      const conclusionContent = await generateChapterContent(outline.title, 'Conclusion');
      setBook(prev => prev ? { ...prev, conclusion: { ...prev.conclusion, content: conclusionContent } } : null);
      handleProgress({ message: 'Your eBook is ready!', percentage: 100 });
    } catch (err) {
      console.error(err);
      setError('Something went wrong while generating your eBook. Please try again.');
      handleProgress({ message: 'Failed', percentage: 0 });
    } finally {
      setIsLoading(false);
    }
  };

  const regenerateChapter = async (chapterIndex: number) => {
    if (!book) return;
    const ch = book.chapters[chapterIndex];
    setBook(prev => { if (!prev) return null; const u = [...prev.chapters]; u[chapterIndex] = { ...u[chapterIndex], isRegenerating: true }; return { ...prev, chapters: u }; });
    try {
      const newContent = await generateChapterContent(book.title, ch.title);
      setBook(prev => { if (!prev) return null; const u = [...prev.chapters]; u[chapterIndex] = { ...u[chapterIndex], content: newContent }; return { ...prev, chapters: u }; });
    } catch { setError(`Failed to regenerate "${ch.title}".`); }
    finally { setBook(prev => { if (!prev) return null; const u = [...prev.chapters]; u[chapterIndex] = { ...u[chapterIndex], isRegenerating: false }; return { ...prev, chapters: u }; }); }
  };

  const rephraseTone = async (chapterIndex: number) => {
    if (!book) return;
    const ch = book.chapters[chapterIndex];
    setBook(prev => { if (!prev) return null; const u = [...prev.chapters]; u[chapterIndex] = { ...u[chapterIndex], isHumanizing: true }; return { ...prev, chapters: u }; });
    try {
      const humanized = await humanizeText(ch.content);
      setBook(prev => { if (!prev) return null; const u = [...prev.chapters]; u[chapterIndex] = { ...u[chapterIndex], content: humanized }; return { ...prev, chapters: u }; });
    } catch { setError(`Failed to rephrase "${ch.title}".`); }
    finally { setBook(prev => { if (!prev) return null; const u = [...prev.chapters]; u[chapterIndex] = { ...u[chapterIndex], isHumanizing: false }; return { ...prev, chapters: u }; }); }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 font-sans">
      <Header />
      <main className="container mx-auto p-4 md:p-8">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-500">
            Turn Your Idea Into a Publishable eBook
          </h2>
          <p className="text-gray-400 mb-8">
            Enter your topic and get a complete, human-sounding eBook — ready for Kindle or any reader.
          </p>
          <TopicForm onGenerate={handleGenerateBook} isLoading={isLoading} />
          {error && (
            <p className="text-red-400 mt-4 bg-red-900/20 border border-red-700 rounded-md px-4 py-3">{error}</p>
          )}
        </div>
        {(isLoading || book) && (
          <div className="mt-12 max-w-5xl mx-auto">
            {isLoading && <ProgressBar message={progress.message} percentage={progress.percentage} />}
            {book && <PreviewPane book={book} onRegenerateChapter={regenerateChapter} onRephraseTone={rephraseTone} />}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
