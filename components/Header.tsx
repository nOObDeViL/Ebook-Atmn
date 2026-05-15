
import React from 'react';
import { BookIcon } from './icons';

export const Header: React.FC = () => {
  return (
    <header className="bg-gray-900/80 backdrop-blur-sm sticky top-0 z-10 border-b border-gray-700">
      <div className="container mx-auto px-4 md:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <BookIcon className="w-8 h-8 text-indigo-500" />
          <h1 className="text-xl font-bold text-white">AI eBook Creator</h1>
        </div>
      </div>
    </header>
  );
};
