import React, { useEffect, useState, useCallback } from 'react';
import { Upload, ClipboardPaste, Image as ImageIcon } from 'lucide-react';

interface FileUploaderProps {
  onImageSelected: (src: string) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onImageSelected }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handlePaste = useCallback((e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const blob = items[i].getAsFile();
        if (blob) {
          const url = URL.createObjectURL(blob);
          onImageSelected(url);
        }
      }
    }
  }, [onImageSelected]);

  useEffect(() => {
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files[0] && files[0].type.startsWith('image/')) {
        const url = URL.createObjectURL(files[0]);
        onImageSelected(url);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
        const url = URL.createObjectURL(e.target.files[0]);
        onImageSelected(url);
      }
  }

  return (
    <div 
        className={`
            w-full h-64 border-4 border-dashed rounded-2xl flex flex-col items-center justify-center
            transition-all duration-300 cursor-pointer group
            ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-slate-400 bg-white'}
        `}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-input')?.click()}
    >
        <div className="flex items-center justify-center w-16 h-16 mb-4 rounded-full bg-slate-100 group-hover:scale-110 transition-transform">
            <ClipboardPaste className="w-8 h-8 text-slate-500" />
        </div>
        <h3 className="text-xl font-semibold text-slate-700 mb-2">Paste Image (Ctrl+V)</h3>
        <p className="text-slate-500 text-sm mb-6">or drag & drop anywhere</p>
        
        <input 
            type="file" 
            id="file-input"
            className="hidden" 
            accept="image/*"
            onChange={handleFileChange}
        />
        
        <div className="flex gap-4 text-xs text-slate-400">
            <span className="flex items-center"><Upload className="w-3 h-3 mr-1"/> Upload</span>
            <span className="flex items-center"><ImageIcon className="w-3 h-3 mr-1"/> JPG, PNG, WEBP</span>
        </div>
    </div>
  );
};