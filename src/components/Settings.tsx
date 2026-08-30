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
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl p-2">
      <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-6">System Settings</h2>

      <div className="space-y-6">
        
        {/* OCR Settings */}
        <div className="glass rounded-[28px] p-7 shadow-xl">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-b border-gray-200/60 dark:border-gray-800 pb-3">Scanner & OCR Configuration</h3>
          
          <div className="space-y-4">
            <label className={`flex items-start gap-4 p-5 rounded-2xl cursor-pointer transition-all border ${ocrEngine === 'paddle' ? 'border-primary bg-primary/10 dark:bg-primary/20 shadow-md' : 'border-gray-200 dark:border-gray-800 bg-white/40 dark:bg-slate-800/40 hover:bg-white/60 dark:hover:bg-slate-800/60'}`}>
              <div className="pt-1">
                <input type="radio" name="ocr" value="paddle" checked={ocrEngine === 'paddle'} onChange={() => handleOcrChange('paddle')} className="w-5 h-5 text-primary focus:ring-primary cursor-pointer" />
              </div>
              <div>
                <h4 className="font-extrabold text-gray-900 dark:text-white text-lg">PaddleOCR (Deep Learning)</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 font-medium leading-relaxed">Requires Modern CPU with Python environment & PaddleOCR installed. High accuracy using background deep learning models.</p>
              </div>
            </label>

            <label className={`flex items-start gap-4 p-5 rounded-2xl cursor-pointer transition-all border ${ocrEngine === 'wasm' ? 'border-primary bg-primary/10 dark:bg-primary/20 shadow-md' : 'border-gray-200 dark:border-gray-800 bg-white/40 dark:bg-slate-800/40 hover:bg-white/60 dark:hover:bg-slate-800/60'}`}>
              <div className="pt-1">
                <input type="radio" name="ocr" value="wasm" checked={ocrEngine === 'wasm'} onChange={() => handleOcrChange('wasm')} className="w-5 h-5 text-primary focus:ring-primary cursor-pointer" />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h4 className="font-extrabold text-gray-900 dark:text-white text-lg">WASM Tesseract (Universal & Offline)</h4>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-xs rounded-full font-bold">Recommended</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 font-medium leading-relaxed">Runs 100% inside Javascript. Zero Python setup required. Supported on all hardware including Windows 7, 10, and 11.</p>
              </div>
            </label>
          </div>
        </div>

        {/* Database Settings */}
        <div className="glass rounded-[28px] p-7 shadow-xl">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-b border-gray-200/60 dark:border-gray-800 pb-3">Data & Backup</h3>
          
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between p-5 bg-white/40 dark:bg-slate-800/40 rounded-2xl border border-gray-200/60 dark:border-gray-800">
            <div>
              <h4 className="font-extrabold text-gray-900 dark:text-white">Local Database Backup</h4>
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 font-medium">Export a complete backup copy of the SQLite database containing all books and transactions.</p>
            </div>
            <button 
              onClick={exportDB}
              className="btn-gradient px-6 py-3 rounded-2xl font-bold shadow-md cursor-pointer flex-shrink-0"
            >
              Export .db File
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
