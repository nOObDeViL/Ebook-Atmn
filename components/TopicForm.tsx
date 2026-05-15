import React, { useState } from 'react';
import { SparklesIcon, LoadingIcon } from './icons';

interface TopicFormProps {
  onGenerate: (topic: string, author: string) => void;
  isLoading: boolean;
}

export const TopicForm: React.FC<TopicFormProps> = ({ onGenerate, isLoading }) => {
  const [topic, setTopic] = useState('');
  const [author, setAuthor] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerate(topic, author);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <input
        type="text"
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        placeholder="Book topic, e.g. 'Mindful Productivity at Work'"
        className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-md focus:ring-2 focus:ring-indigo-500 focus:outline-none transition"
        disabled={isLoading}
      />
      <input
        type="text"
        value={author}
        onChange={(e) => setAuthor(e.target.value)}
        placeholder="Author name (optional)"
        className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-md focus:ring-2 focus:ring-indigo-500 focus:outline-none transition"
        disabled={isLoading}
      />
      <button
        type="submit"
        disabled={isLoading}
        className="w-full flex items-center justify-center px-6 py-3 bg-indigo-600 text-white font-semibold rounded-md hover:bg-indigo-700 disabled:bg-indigo-500 disabled:cursor-not-allowed transition whitespace-nowrap"
      >
        {isLoading ? (
          <><LoadingIcon className="w-5 h-5 mr-2" />Generating…</>
        ) : (
          <><SparklesIcon className="w-5 h-5 mr-2" />Generate eBook</>
        )}
      </button>
    </form>
  );
};
