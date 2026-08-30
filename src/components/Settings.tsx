import { useState } from 'react';
const { ipcRenderer } = (window as any).require('electron');

export function Settings() {
  const [ocrEngine, setOcrEngine] = useState(() => {
    return localStorage.getItem('ocrEngine') || 'wasm';
  });

  const handleOcrChange = (engine: string) => {
    setOcrEngine(engine);
    localStorage.setItem('ocrEngine', engine);
  };

  const exportDB = async () => {
    const result = await ipcRenderer.invoke('export-database');
    if (result.success) {
      alert(`Database backed up successfully to:\n${result.path}`);
    } else if (result.error !== 'Cancelled') {
      alert(`Backup failed: ${result.error}`);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl">
      <h2 className="text-3xl font-bold text-gray-800 dark:text-gray-100 mb-6">System Settings</h2>

      <div className="space-y-6">
        
        {/* OCR Settings */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-2xl shadow-xl p-6">
          <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Scanner & OCR Configuration</h3>
          
          <div className="space-y-4">
            <label className="flex items-start gap-4 p-4 border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-xl cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors">
              <div className="pt-1">
                <input type="radio" name="ocr" value="paddle" checked={ocrEngine === 'paddle'} onChange={() => handleOcrChange('paddle')} className="w-5 h-5 text-indigo-600 focus:ring-indigo-500" />
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white text-lg">PaddleOCR (Deep Learning)</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Requires Modern CPU (AVX Support). Extremely high accuracy using Python background processing. Ideal for modern college desktop PCs.</p>
              </div>
            </label>

            <label className="flex items-start gap-4 p-4 border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 rounded-xl cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <div className="pt-1">
                <input type="radio" name="ocr" value="wasm" checked={ocrEngine === 'wasm'} onChange={() => handleOcrChange('wasm')} className="w-5 h-5 text-indigo-600 focus:ring-indigo-500" />
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white text-lg">WASM Tesseract (Universal)</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Runs purely in Javascript. Supported on all legacy hardware including Windows 7 with older Intel Pentium/Core 2 Duo processors.</p>
                <div className="mt-2 inline-block px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-500 text-xs rounded-md font-medium border border-green-200 dark:border-green-900">Active (Recommended for Dev)</div>
              </div>
            </label>
          </div>
        </div>

        {/* Database Settings */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-2xl shadow-xl p-6">
          <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Data & Backup</h3>
          
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between p-4 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-800">
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white">Local Database Backup</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Export a complete backup of the SQLite database containing all books and transactions.</p>
            </div>
            <button 
              onClick={exportDB}
              className="px-5 py-2.5 bg-gray-800 hover:bg-gray-900 text-white dark:bg-gray-200 dark:hover:bg-white dark:text-gray-900 rounded-lg font-medium shadow transition-colors flex-shrink-0"
            >
              Export .db File
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
