
import React from 'react';

interface ProgressBarProps {
  message: string;
  percentage: number;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ message, percentage }) => {
  return (
    <div className="w-full bg-gray-800 border border-gray-700 rounded-lg p-4 shadow-lg">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-gray-300">{message}</span>
        <span className="text-sm font-bold text-indigo-400">{Math.round(percentage)}%</span>
      </div>
      <div className="w-full bg-gray-700 rounded-full h-2.5">
        <div
          className="bg-gradient-to-r from-purple-500 to-indigo-600 h-2.5 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${percentage}%` }}
        ></div>
      </div>
    </div>
  );
};
