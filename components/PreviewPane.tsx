import React, { useState } from 'react';
import type { Book, Chapter } from '../types';
import { DownloadIcon, LoadingIcon, RegenerateIcon, RephraseIcon, KindleIcon, EpubIcon } from './icons';
import { generateEpub } from '../services/epubService';
import { generateKindleEpub } from '../services/kindleService';

interface PreviewPaneProps {
  book: Book;
  onRegenerateChapter: (idx: number) => void;
  onRephraseTone: (idx: number) => void;
}

const ChapterView: React.FC<{
  chapter: Chapter;
  chapterIndex: number;
  chapterNum?: string;
  onRegenerateChapter: (idx: number) => void;
  onRephraseTone: (idx: number) => void;
  isEditable: boolean;
}> = ({ chapter, chapterIndex, chapterNum, onRegenerateChapter, onRephraseTone, isEditable }) => (
  <div className="prose prose-invert max-w-none prose-h2:text-2xl prose-h2:font-bold prose-h2:border-b prose-h2:border-gray-700 prose-h2:pb-2 prose-p:text-gray-300">
    {chapterNum && <p className="text-sm text-indigo-400 font-medium mb-1 not-prose">{chapterNum}</p>}
    <h2>{chapter.title}</h2>
    {isEditable && (
      <div className="flex items-center space-x-2 my-4 not-prose">
        <button
          onClick={() => onRegenerateChapter(chapterIndex)}
          disabled={chapter.isRegenerating || chapter.isHumanizing}
          className="flex items-center text-sm px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-md disabled:opacity-50 transition"
        >
          {chapter.isRegenerating ? <LoadingIcon className="w-4 h-4 mr-1.5" /> : <RegenerateIcon className="w-4 h-4 mr-1.5" />}
          Regenerate
        </button>
        <button
          onClick={() => onRephraseTone(chapterIndex)}
          disabled={chapter.isRegenerating || chapter.isHumanizing}
          className="flex items-center text-sm px-3 py-1.5 bg-purple-700 hover:bg-purple-600 rounded-md disabled:opacity-50 transition"
        >
          {chapter.isHumanizing ? <LoadingIcon className="w-4 h-4 mr-1.5" /> : <RephraseIcon className="w-4 h-4 mr-1.5" />}
          Humanize
        </button>
      </div>
    )}
    {chapter.image ? (
      <img src={chapter.image} alt={chapter.title} className="w-full aspect-video object-cover rounded-lg my-6 not-prose shadow-xl" />
    ) : chapter.content ? (
      <div className="w-full aspect-video bg-gray-800 rounded-lg my-6 flex items-center justify-center not-prose">
        <LoadingIcon className="w-8 h-8 text-gray-500" />
      </div>
    ) : null}
    {chapter.content ? (
      chapter.content.split('\n').filter(p => p.trim()).map((p, i) => <p key={i}>{p}</p>)
    ) : (
      <div className="space-y-3">
        <div className="h-4 bg-gray-700 rounded w-full animate-pulse" />
        <div className="h-4 bg-gray-700 rounded w-5/6 animate-pulse" />
        <div className="h-4 bg-gray-700 rounded w-full animate-pulse" />
      </div>
    )}
  </div>
);

export const PreviewPane: React.FC<PreviewPaneProps> = ({ book, onRegenerateChapter, onRephraseTone }) => {
  const [isExportingEpub, setIsExportingEpub] = useState(false);
  const [isExportingKindle, setIsExportingKindle] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleEpubDownload = async () => {
    setIsExportingEpub(true);
    setExportError(null);
    try {
      const blob = await generateEpub(book);
      downloadBlob(blob, `${book.title.replace(/\s+/g, '_')}.epub`);
    } catch (err) {
      console.error(err);
      setExportError('Failed to export EPUB. Please try again.');
    } finally {
      setIsExportingEpub(false);
    }
  };

  const handleKindleDownload = async () => {
    setIsExportingKindle(true);
    setExportError(null);
    try {
      const blob = await generateKindleEpub(book);
      downloadBlob(blob, `${book.title.replace(/\s+/g, '_')}_Kindle.epub`);
    } catch (err) {
      console.error(err);
      setExportError('Failed to export Kindle EPUB. Please try again.');
    } finally {
      setIsExportingKindle(false);
    }
  };

  const safeName = (s: string) => s.replace(/[^a-z0-9]/gi, '_');

  return (
    <div className="bg-gray-800/50 border border-gray-700 rounded-xl shadow-2xl p-6 md:p-10 mt-8">
      {/* Book header */}
      <div className="flex flex-col md:flex-row md:items-start gap-6 mb-10">
        {book.coverImage && (
          <img
            src={book.coverImage}
            alt="Book cover"
            className="w-40 md:w-48 rounded-lg shadow-2xl object-cover flex-shrink-0 mx-auto md:mx-0"
            style={{ aspectRatio: '2/3' }}
          />
        )}
        <div className="flex-1">
          <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-2">{book.title}</h1>
          <p className="text-indigo-300 text-sm mb-2">by {book.author}</p>
          {book.description && (
            <p className="text-gray-400 italic text-sm mb-4">{book.description}</p>
          )}

          {/* Export buttons */}
          <div className="flex flex-col sm:flex-row gap-3 mt-4">
            <button
              onClick={handleEpubDownload}
              disabled={isExportingEpub || isExportingKindle}
              className="flex items-center justify-center px-5 py-2.5 bg-green-600 text-white font-semibold rounded-md hover:bg-green-700 disabled:opacity-50 transition"
            >
              {isExportingEpub ? <LoadingIcon className="w-5 h-5 mr-2" /> : <EpubIcon className="w-5 h-5 mr-2" />}
              {isExportingEpub ? 'Exporting…' : 'Download EPUB'}
            </button>
            <button
              onClick={handleKindleDownload}
              disabled={isExportingEpub || isExportingKindle}
              className="flex items-center justify-center px-5 py-2.5 bg-amber-600 text-white font-semibold rounded-md hover:bg-amber-700 disabled:opacity-50 transition"
            >
              {isExportingKindle ? <LoadingIcon className="w-5 h-5 mr-2" /> : <KindleIcon className="w-5 h-5 mr-2" />}
              {isExportingKindle ? 'Exporting…' : 'Download Kindle EPUB'}
            </button>
          </div>

          <div className="mt-3 text-xs text-gray-500 space-y-0.5">
            <p><span className="text-green-400 font-medium">EPUB</span> — works on Apple Books, Kobo, Google Play Books, and most readers.</p>
            <p><span className="text-amber-400 font-medium">Kindle EPUB</span> — upload directly to Amazon KDP for Kindle publishing.</p>
          </div>

          {exportError && (
            <p className="text-red-400 mt-3 text-sm">{exportError}</p>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="space-y-12">
        <div className="prose prose-invert max-w-none prose-p:text-gray-300">
          <h2>Introduction</h2>
          {book.introduction.content
            ? book.introduction.content.split('\n').filter(p => p.trim()).map((p, i) => <p key={i}>{p}</p>)
            : <div className="h-20 bg-gray-700 rounded animate-pulse" />}
        </div>

        {book.chapters.map((chapter, index) => (
          <ChapterView
            key={index}
            chapter={chapter}
            chapterIndex={index}
            chapterNum={`Chapter ${index + 1}`}
            onRegenerateChapter={onRegenerateChapter}
            onRephraseTone={onRephraseTone}
            isEditable
          />
        ))}

        <div className="prose prose-invert max-w-none prose-p:text-gray-300">
          <h2>Conclusion</h2>
          {book.conclusion.content
            ? book.conclusion.content.split('\n').filter(p => p.trim()).map((p, i) => <p key={i}>{p}</p>)
            : <div className="h-20 bg-gray-700 rounded animate-pulse" />}
        </div>

        <div className="border-t border-gray-700 pt-8 text-center text-gray-500">
          <p className="font-bold text-gray-400">About the Author</p>
          <p className="mt-2">{book.author}</p>
          <p className="mt-4 text-xs">Copyright © {new Date().getFullYear()} {book.author}. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};
