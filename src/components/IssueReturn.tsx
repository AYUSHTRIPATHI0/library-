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
  const [extractedData, setExtractedData] = useState({ studentId: '', studentName: '', bookIsbn: '' });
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
            bookIsbn: foundBookIsbn
        });
      } else {
        // PaddleOCR (Python IPC) implementation
        const result = await ipcRenderer.invoke('process-smart-ocr', base64Image);
        if (result.success) {
          setRawOcrText(JSON.stringify(result.data, null, 2));
          setExtractedData({
            studentId: result.data.studentId || '',
            studentName: result.data.studentName || '',
            bookIsbn: result.data.bookIsbn || ''
          });
        } else {
          console.error("PaddleOCR Error:", result.error);
          setRawOcrText(`Error: ${result.error}`);
          alert("Smart OCR failed: " + (result.error || "Unknown error"));
        }
      }
    } catch (err) {
      console.error("OCR Error:", err);
      alert("OCR processing failed. " + err);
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
      setExtractedData({ studentId: '', studentName: '', bookIsbn: '' });
      setRawOcrText('');

    } catch (err) {
      alert("Transaction failed due to an unexpected error.");
      console.error(err);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col gap-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-3">
          <QrCode className="text-primary w-8 h-8" />
          Issue & Return
        </h2>
        <p className="text-gray-500 mt-1">Smart Smartphone Camera Integration & Offline OCR</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full min-h-0">
        
        {/* Smartphone Scanner Section */}
        <div className="glass p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col items-center justify-center text-center">
          <div className="bg-primary/10 p-4 rounded-full mb-4">
            <Camera className="w-10 h-10 text-primary" />
          </div>
          <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-200 mb-2">Smartphone Scanner</h3>
          <p className="text-gray-500 max-w-sm mb-6">
            Scan this QR code with your phone (on the same Wi-Fi) to turn it into a wireless document scanner.
          </p>

          <div className="bg-white p-4 rounded-2xl shadow-inner mb-6 border-2 border-dashed border-gray-300 flex items-center justify-center">
            {/* Real QR Code using qrcode.react */}
            {serverUrl ? (
              <div className="flex flex-col items-center">
                <QRCodeSVG value={serverUrl} size={160} />
                <p className="mt-4 font-mono text-sm font-semibold text-primary">{serverUrl}</p>
              </div>
            ) : (
              <div className="w-40 h-40 animate-pulse bg-gray-200 rounded-lg"></div>
            )}
          </div>

          <div className="text-sm text-gray-400 font-medium">100% Offline • Zero Internet • Secure</div>
        </div>

        {/* OCR Result & Manual Entry Form */}
        <div className="glass p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-y-auto">
          <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl mb-6">
            <button 
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'issue' ? 'bg-white dark:bg-slate-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
              onClick={() => setActiveTab('issue')}
            >
              Issue Book
            </button>
            <button 
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'return' ? 'bg-white dark:bg-slate-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
              onClick={() => setActiveTab('return')}
            >
              Return Book
            </button>
          </div>
          
          {scannedImage && (
            <div className="mb-6 p-4 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-gray-700">
              <div className="flex gap-4">
                <img src={scannedImage} alt="Scanned" className="w-24 h-24 object-cover rounded-lg border border-gray-300" />
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                    {isProcessing ? <span className="animate-pulse">Running AI OCR...</span> : <><CheckCircle2 className="w-5 h-5 text-green-500"/> Data Extracted</>}
                  </h4>
                  {!isProcessing && (
                    <div className="mt-2 space-y-1 text-sm text-gray-600 dark:text-gray-400 font-mono">
                      <p>Found ID: {extractedData.studentId}</p>
                      {extractedData.studentName && <p>Found Name: {extractedData.studentName}</p>}
                      <p>Found ISBN: {extractedData.bookIsbn}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleTransaction} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-2"><User className="w-4 h-4"/> Student ID</label>
              <input 
                type="text" required
                className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                value={extractedData.studentId || studentId} 
                onChange={e => { setStudentId(e.target.value); setExtractedData(prev => ({...prev, studentId: ''})) }}
                placeholder="Student Roll No / ID"
              />
            </div>
            
            {activeTab === 'issue' && (
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-2"><User className="w-4 h-4"/> Student Name</label>
                <input 
                  type="text" required
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                  value={extractedData.studentName || studentName} 
                  onChange={e => { setStudentName(e.target.value); setExtractedData(prev => ({...prev, studentName: ''})) }}
                  placeholder="Student Name"
                />
              </div>
            )}

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-2"><BookIcon className="w-4 h-4"/> Book Identifier (ID/ISBN)</label>
              <input 
                type="text" required
                list="books-datalist"
                className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                value={extractedData.bookIsbn || bookId} 
                onChange={e => { setBookId(e.target.value); setExtractedData(prev => ({...prev, bookIsbn: ''})) }}
                placeholder="Select or enter Book ISBN / Local ID"
              />
              <datalist id="books-datalist">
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
              </datalist>
            </div>
            
            <button 
              type="submit"
              className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-3 rounded-xl transition-colors flex justify-center items-center gap-2 mt-6 shadow-lg shadow-primary/30"
            >
              <Send className="w-5 h-5" />
              {activeTab === 'issue' ? 'Issue Book Now' : 'Process Return'}
            </button>
          </form>
          
          {/* Debug Block */}
          {rawOcrText && (
            <div className="mt-4 p-3 bg-gray-900 text-green-400 text-xs font-mono rounded-lg overflow-x-auto whitespace-pre-wrap max-h-40 overflow-y-auto">
              <strong>[Debug] Raw OCR Text:</strong><br />
              {rawOcrText}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
