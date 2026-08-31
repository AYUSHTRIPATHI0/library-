import { useState, useEffect } from 'react';
import { QrCode, Camera, Send, CheckCircle2, User, Book as BookIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import Tesseract from 'tesseract.js';

const { ipcRenderer } = (window as any).require('electron');

export function IssueReturn() {
  const [serverUrl, setServerUrl] = useState('');
  const [scannedImage, setScannedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [rawOcrText, setRawOcrText] = useState('');
  const [extractedData, setExtractedData] = useState({ studentId: '', studentName: '', validUpto: '', bookIsbn: '' });
  const [originalOcrData, setOriginalOcrData] = useState({ studentId: '', studentName: '' }); // For auto-learning dictionary
  const [activeTab, setActiveTab] = useState<'issue' | 'return'>('issue');

  // Form State
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [bookId, setBookId] = useState('');
  const [availableBooks, setAvailableBooks] = useState<any[]>([]);
  const [allBooks, setAllBooks] = useState<any[]>([]);
  
  useEffect(() => {
    // 1. Get the local web server IP for the QR Code
    ipcRenderer.invoke('get-server-info').then((info: any) => {
      setServerUrl(`https://${info.ip}:${info.port}/camera.html`);
    });

    // 2. Listen for incoming photos from the smartphone
    const handleImage = (_event: any, base64Image: string) => {
      setScannedImage(base64Image);
      processOCR(base64Image);
    };

    ipcRenderer.on('image-received', handleImage);

    // 3. Fetch books for the datalist dropdown
    ipcRenderer.invoke('get-available-books').then(setAvailableBooks);
    ipcRenderer.invoke('get-books').then(setAllBooks);

    return () => {
      ipcRenderer.removeListener('image-received', handleImage);
    };
  }, [activeTab]); // Refetch when switching tabs to keep stock updated

  const preprocessImage = (base64Str: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(base64Str);
        
        // Draw original
        ctx.drawImage(img, 0, 0);
        
        // Get pixels
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // Calculate average brightness for dynamic thresholding
        let totalBrightness = 0;
        for (let i = 0; i < data.length; i += 4) {
          totalBrightness += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        }
        const avgBrightness = totalBrightness / (data.length / 4);
        const threshold = avgBrightness * 0.9; // Slightly darker than average
        
        // Apply Grayscale and high contrast binarization
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          
          let gray = 0.299 * r + 0.587 * g + 0.114 * b;
          
          // dynamic threshold
          gray = gray > threshold ? 255 : 0; 
          
          data[i] = gray;
          data[i + 1] = gray;
          data[i + 2] = gray;
        }
        
        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = base64Str;
    });
  };

  const processOCR = async (base64Image: string) => {
    setIsProcessing(true);
    try {
      const ocrEngine = localStorage.getItem('ocrEngine') || 'wasm';

      if (ocrEngine === 'wasm') {
        // Pre-process image to B&W high contrast for Tesseract
        const processedImage = await preprocessImage(base64Image);

        // Tesseract.js (WASM) implementation
        const result = await Tesseract.recognize(processedImage, 'eng');
        const fullText = result.data.text;
        console.log("Raw Tesseract Output:", fullText);
        setRawOcrText(fullText); // Save to state for debugging
        
        let foundStudentId = "";
        let foundStudentName = "";
        let foundBookIsbn = "";

        // Regex logic (looser for Tesseract)
        const cardMatch = fullText.match(/Card\s*No\.?\s*[:\-]?\s*([^\n\s]+)/i);
        if (cardMatch) {
            foundStudentId = cardMatch[1].trim();
        } else {
            // Very loose fallback: Look for any string with digits/letters resembling a typical college ID
            const fallback = fullText.match(/(STU-\d{4,}|BCA\/\d{4}\/[^\n\s]+|\b\d{4,10}\b)/i);
            if (fallback) foundStudentId = fallback[1].trim();
        }

        const nameMatch = fullText.match(/Name\s*[:\-]?\s*([A-Za-z\s]+)/i);
        if (nameMatch) {
            const nameParts = nameMatch[1].trim().split(/\s+/);
            foundStudentName = nameParts.slice(0, 2).join(" ");
        }

        const isbnMatch = fullText.match(/(?:ISBN(?:-1[03])?:? )?(?=[0-9X]{10}$|(?=(?:[0-9]+[- ]){3})[- 0-9X]{13}$|97[89][0-9]{10}$|(?=(?:[0-9]+[- ]){4})[- 0-9]{17}$)(?:97[89][- ]?)?[0-9]{1,5}[- ]?[0-9]+[- ]?[0-9]+[- ]?[0-9X]/i);
        if (isbnMatch) {
            foundBookIsbn = isbnMatch[0].replace(/[^0-9X]/gi, '');
        } else {
            const basicIsbn = fullText.match(/\b\d{10,13}\b/);
            if (basicIsbn) foundBookIsbn = basicIsbn[0];
        }

        setExtractedData({
            studentId: foundStudentId,
            studentName: foundStudentName,
            validUpto: '',
            bookIsbn: foundBookIsbn
        });
        setOriginalOcrData({ studentId: foundStudentId, studentName: foundStudentName });
      } else {
        // PaddleOCR (Python IPC) implementation
        const result = await ipcRenderer.invoke('process-smart-ocr', base64Image);
        if (result && result.success && result.data) {
          setRawOcrText(JSON.stringify(result.data, null, 2));
          setExtractedData({
            studentId: result.data.studentId || '',
            studentName: result.data.studentName || '',
            validUpto: result.data.validUpto || '',
            bookIsbn: result.data.bookIsbn || ''
          });
          setOriginalOcrData({
            studentId: result.data.studentId || '',
            studentName: result.data.studentName || ''
          });
        } else {
          console.error("PaddleOCR Error:", result?.error);
          setRawOcrText(`[PaddleOCR Error]\n${result?.error || 'Failed to process image with PaddleOCR'}`);
          alert("PaddleOCR Error: " + (result?.error || "Failed to process image with PaddleOCR"));
        }
      }
    } catch (err) {
      console.error("OCR Error:", err);
      alert("OCR Error: " + err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const currentStudentId = extractedData.studentId || studentId;
    const currentBookIsbn = extractedData.bookIsbn || bookId;
    const currentStudentName = extractedData.studentName || studentName;
    
    if (!currentStudentId || !currentBookIsbn) {
      alert("Student ID and Book ISBN are required!");
      return;
    }

    // AI Auto-Learning: Save manual corrections to the dictionary
    if (originalOcrData.studentId && currentStudentId !== originalOcrData.studentId) {
       ipcRenderer.invoke('save-ocr-correction', { wrongText: originalOcrData.studentId, correctText: currentStudentId });
    }
    if (originalOcrData.studentName && currentStudentName !== originalOcrData.studentName) {
       ipcRenderer.invoke('save-ocr-correction', { wrongText: originalOcrData.studentName, correctText: currentStudentName });
    }

    try {
      if (activeTab === 'issue') {
        const result = await ipcRenderer.invoke('issue-book', {
          studentId: currentStudentId,
          studentName: currentStudentName || 'Unknown Student',
          bookIsbn: currentBookIsbn
        });
        
        if (result.success) {
          alert('Book issued successfully to ' + (currentStudentName || currentStudentId));
        } else {
          alert('Failed to issue book: ' + result.error);
        }
      } else {
        const result = await ipcRenderer.invoke('return-book', {
          studentId: currentStudentId,
          bookIsbn: currentBookIsbn
        });
        
        if (result.success) {
          alert('Book returned successfully!');
        } else {
          alert('Failed to return book: ' + result.error);
        }
      }

      // Reset form
      setStudentId('');
      setStudentName('');
      setBookId('');
      setScannedImage(null);
      setExtractedData({ studentId: '', studentName: '', validUpto: '', bookIsbn: '' });
      setOriginalOcrData({ studentId: '', studentName: '' });
      setRawOcrText('');

    } catch (err) {
      alert("Transaction failed due to an unexpected error.");
      console.error(err);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col gap-6 p-2">
      <div>
        <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-3">
          <QrCode className="text-primary w-8 h-8" />
          Issue & Return
        </h2>
        <p className="text-gray-600 dark:text-gray-300 mt-1 font-medium">Smart Smartphone Camera Integration & Offline OCR</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full min-h-0">
        
        {/* Smartphone Scanner Section */}
        <div className="glass p-8 rounded-[32px] flex flex-col items-center justify-center text-center relative overflow-hidden group">
          {/* Subtle animated background glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-all duration-700"></div>
          
          <div className="bg-gradient-to-br from-primary to-accent p-4 rounded-2xl mb-6 shadow-lg shadow-primary/30 relative z-10">
            <Camera className="w-10 h-10 text-white" />
          </div>
          <h3 className="text-2xl font-extrabold text-gray-900 dark:text-white mb-3 relative z-10">Smartphone Scanner</h3>
          <p className="text-gray-600 dark:text-gray-300 max-w-sm mb-8 text-sm leading-relaxed relative z-10 font-medium">
            Scan this QR code with your phone (on the same Wi-Fi) to turn it into a wireless AI document scanner.
          </p>

          <div className="bg-white p-5 rounded-3xl shadow-xl shadow-black/5 mb-8 border border-gray-200 flex items-center justify-center relative z-10 transform transition-transform hover:scale-105 duration-300">
            {serverUrl ? (
              <div className="flex flex-col items-center">
                <QRCodeSVG value={serverUrl} size={180} />
                <p className="mt-5 font-mono text-xs font-bold text-primary bg-primary/10 px-3.5 py-1.5 rounded-full">{serverUrl}</p>
              </div>
            ) : (
              <div className="w-[180px] h-[180px] animate-pulse bg-gray-100 rounded-2xl flex items-center justify-center">
                <span className="text-gray-500 text-sm font-medium">Starting server...</span>
              </div>
            )}
          </div>

          <div className="text-xs text-gray-500 dark:text-gray-400 font-bold tracking-wider uppercase relative z-10 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            100% Offline • Zero Internet • Secure
          </div>
        </div>

        {/* OCR Result & Manual Entry Form */}
        <div className="glass p-8 rounded-[32px] overflow-y-auto flex flex-col shadow-xl">
          {/* Segmented Control */}
          <div className="flex bg-white/40 dark:bg-black/20 p-1.5 rounded-2xl mb-8 border border-white/50 dark:border-white/5 relative">
            <div className={`absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] bg-white dark:bg-slate-700 rounded-xl shadow transition-all duration-300 ${activeTab === 'issue' ? 'left-1.5' : 'left-[calc(50%+4px)]'}`}></div>
            <button 
              className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all relative z-10 ${activeTab === 'issue' ? 'text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
              onClick={() => setActiveTab('issue')}
            >
              Issue Book
            </button>
            <button 
              className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all relative z-10 ${activeTab === 'return' ? 'text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
              onClick={() => setActiveTab('return')}
            >
              Return Book
            </button>
          </div>
          
          {scannedImage && (
            <div className="mb-8 p-5 rounded-2xl bg-white/60 dark:bg-slate-800/60 border border-white/60 dark:border-white/10 shadow-sm backdrop-blur-md">
              <div className="flex gap-5">
                <img src={scannedImage} alt="Scanned" className="w-24 h-24 object-cover rounded-xl shadow-md border border-gray-100 dark:border-gray-700" />
                <div className="flex-1">
                  <h4 className="font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2 mb-3">
                    {isProcessing ? <span className="animate-pulse text-primary flex items-center gap-2"><div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div> Running AI OCR...</span> : <><CheckCircle2 className="w-5 h-5 text-green-500 drop-shadow-sm"/> <span className="text-green-600 dark:text-green-400">Data Extracted</span></>}
                  </h4>
                  {!isProcessing && (
                    <div className="space-y-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white/40 dark:bg-black/20 p-3 rounded-xl border border-white/30 dark:border-white/5">
                      <p><span className="text-gray-400 dark:text-gray-500">ID:</span> {extractedData.studentId || <span className="text-gray-300 italic">Not found</span>}</p>
                      {activeTab === 'issue' && <p><span className="text-gray-400 dark:text-gray-500">Name:</span> {extractedData.studentName || <span className="text-gray-300 italic">Not found</span>}</p>}
                      {extractedData.validUpto && <p><span className="text-gray-400 dark:text-gray-500">Valid Upto:</span> <span className="text-amber-500 font-semibold">{extractedData.validUpto}</span></p>}
                      <p><span className="text-gray-400 dark:text-gray-500">ISBN:</span> {extractedData.bookIsbn || <span className="text-gray-300 italic">Not found</span>}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleTransaction} className="space-y-5 flex-1 flex flex-col">
            <div className="space-y-5">
              <div>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2"><User className="w-4 h-4 text-primary"/> Student ID</label>
                <input 
                  type="text" required
                  className="premium-input"
                  value={extractedData.studentId || studentId} 
                  onChange={e => { setStudentId(e.target.value); setExtractedData(prev => ({...prev, studentId: ''})) }}
                  placeholder="e.g. STU-1234"
                />
              </div>
              
              <div className={`transition-all duration-300 overflow-hidden ${activeTab === 'issue' ? 'max-h-24 opacity-100' : 'max-h-0 opacity-0'}`}>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2"><User className="w-4 h-4 text-primary"/> Student Name</label>
                <input 
                  type="text" required={activeTab === 'issue'}
                  className="premium-input"
                  value={extractedData.studentName || studentName} 
                  onChange={e => { setStudentName(e.target.value); setExtractedData(prev => ({...prev, studentName: ''})) }}
                  placeholder="e.g. John Doe"
                />
              </div>

              <div>
              <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2"><BookIcon className="w-4 h-4 text-primary"/> Book Identifier (ISBN/ID)</label>
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  className="premium-input flex-1 bg-white dark:bg-slate-800"
                  value={extractedData.bookIsbn || bookId}
                  onChange={e => { setBookId(e.target.value); setExtractedData(prev => ({...prev, bookIsbn: ''})) }}
                >
                  <option value="">-- Select from Library --</option>
                  {activeTab === 'issue' 
                    ? availableBooks.map(b => (
                        <option key={b.id} value={b.isbn || b.id.toString()}>
                          {b.title} (Stock: {b.available_stock})
                        </option>
                      ))
                    : allBooks.map(b => (
                        <option key={b.id} value={b.isbn || b.id.toString()}>
                          {b.title}
                        </option>
                      ))
                  }
                </select>
                <div className="hidden sm:flex items-center justify-center text-xs font-bold text-gray-400">OR</div>
                <input 
                  type="text" required
                  className="premium-input flex-1"
                  value={extractedData.bookIsbn || bookId} 
                  onChange={e => { setBookId(e.target.value); setExtractedData(prev => ({...prev, bookIsbn: ''})) }}
                  placeholder="Scan/Enter ISBN manually"
                />
              </div>
              </div>
            </div>
            
            <div className="mt-auto pt-6">
              <button 
                type="submit"
                className="w-full btn-gradient py-4 rounded-2xl flex justify-center items-center gap-2 text-lg"
              >
                <Send className="w-5 h-5" />
                {activeTab === 'issue' ? 'Issue Book Now' : 'Process Return'}
              </button>
            </div>
          </form>
          
          {/* Debug Block */}
          {rawOcrText && (
            <div className="mt-6 p-4 bg-gray-900/90 text-green-400 text-xs font-mono rounded-2xl overflow-x-auto whitespace-pre-wrap max-h-40 overflow-y-auto border border-gray-700">
              <strong className="text-white">_Debug Log: Raw OCR Output_</strong><br /><br />
              {rawOcrText}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
