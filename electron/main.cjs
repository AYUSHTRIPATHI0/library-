const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { setupDatabase } = require('./database.cjs');
const { startLocalServer } = require('./server.cjs');

// Keep a global reference of the window object.
let mainWindow;
let db;
let serverInfo;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 768,
    show: false, // Hide until maximized
    // Custom Frameless Window Configuration
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#ffffff',
      symbolColor: '#000000',
    },
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false, // For simplicity in this offline app
    }
  });

  // Remove the default top menu bar
  mainWindow.setMenu(null);

  // Maximize the window automatically (pseudo full-screen)
  mainWindow.maximize();
  
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools(); // Automatically open Chrome DevTools in Dev mode
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // 1. Setup SQLite Database Automatically on First Launch
  db = setupDatabase();
  
  // 2. Start Local Web Server for Mobile Camera Integration
  serverInfo = startLocalServer((base64Image) => {
    // When an image is received from the mobile phone, send it to the React frontend
    if (mainWindow) {
      mainWindow.webContents.send('image-received', base64Image);
    }
  });

  // 3. Python OCR is loaded ON-DEMAND only (not at startup) to save RAM.
  // The ocr-env venv path is resolved once here for reuse in the IPC handler.
  const fs = require('fs');
  const venvPathLinux = path.join(__dirname, '..', 'ocr-env', 'bin', 'python3');
  const venvPathWin = path.join(__dirname, '..', 'ocr-env', 'Scripts', 'python.exe');
  global._ocrPythonExe = fs.existsSync(venvPathLinux) ? venvPathLinux : fs.existsSync(venvPathWin) ? venvPathWin : 'python3';
  console.log('[OCR] Python executable resolved to:', global._ocrPythonExe);

  // 4. Expose Server Info (IP and Port) to the frontend via IPC
  ipcMain.handle('get-server-info', () => {
    return { ip: serverInfo.ip, port: serverInfo.port };
  });
  
  // 5. Create the Main Window
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// --- IPC Handlers for Database Operations ---

// IPC to get all books
ipcMain.handle('get-books', () => {
  try {
    return db.prepare('SELECT * FROM books ORDER BY title ASC').all();
  } catch (error) {
    console.error('Error fetching books:', error);
    return [];
  }
});

// IPC to get available books (in stock)
ipcMain.handle('get-available-books', () => {
  try {
    // Calculates available stock by subtracting issued (unreturned) books from total quantity
    const stmt = db.prepare(`
      SELECT * FROM (
        SELECT b.id, b.title, b.isbn, b.quantity,
               (b.quantity - (SELECT COUNT(*) FROM transactions t WHERE t.book_id = b.id AND t.return_date IS NULL)) as available_stock
        FROM books b
      ) WHERE available_stock > 0
      ORDER BY title ASC
    `);
    return stmt.all();
  } catch (error) {
    console.error('Error fetching available books:', error);
    return [];
  }
});

// IPC to add a new book
ipcMain.handle('add-book', (event, book) => {
  try {
    const stmt = db.prepare('INSERT INTO books (title, author, isbn, quantity, cover_image) VALUES (?, ?, ?, ?, ?)');
    const info = stmt.run(book.title, book.author, book.isbn, book.quantity, book.cover_image || null);
    return { success: true, id: info.lastInsertRowid };
  } catch (error) {
    console.error('Error adding book:', error);
    return { success: false, error: error.message };
  }
});

// IPC to delete a book
ipcMain.handle('delete-book', (event, id) => {
  try {
    db.prepare('DELETE FROM books WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting book:', error);
    return { success: false, error: error.message };
  }
});

// IPC for Dashboard Stats
ipcMain.handle('get-dashboard-stats', () => {
  try {
    const totalBooks = db.prepare('SELECT SUM(quantity) as total FROM books').get().total || 0;
    const issuedBooks = db.prepare('SELECT COUNT(*) as count FROM transactions WHERE return_date IS NULL').get().count;
    // Overdue logic: just a basic example where due_date < current date
    const overdueBooks = db.prepare("SELECT COUNT(*) as count FROM transactions WHERE return_date IS NULL AND date(due_date) < date('now')").get().count;
    
    const recentTransactions = db.prepare(`
      SELECT t.*, b.title as book_title 
      FROM transactions t 
      JOIN books b ON t.book_id = b.id 
      ORDER BY t.issue_date DESC LIMIT 5
    `).all();

    return { totalBooks, issuedBooks, overdueBooks, recentTransactions };
  } catch (error) {
    console.error('Error fetching stats:', error);
    return { totalBooks: 0, issuedBooks: 0, overdueBooks: 0, recentTransactions: [] };
  }
});

// IPC to issue a book
ipcMain.handle('issue-book', async (event, { studentId, studentName, bookIsbn }) => {
  try {
    let book = db.prepare('SELECT id FROM books WHERE isbn = ?').get(bookIsbn);
    if (!book) {
      const insertBook = db.prepare('INSERT INTO books (title, author, isbn) VALUES (?, ?, ?)');
      const result = insertBook.run('Unknown Title (Scan)', 'Unknown Author', bookIsbn);
      book = { id: result.lastInsertRowid };
    }

    const issueDate = new Date().toISOString();
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 14);

    const insertStmt = db.prepare(`
      INSERT INTO transactions (student_id, student_name, book_id, issue_date, due_date)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertStmt.run(studentId, studentName, book.id, issueDate, dueDate.toISOString());
    return { success: true };
  } catch (error) {
    console.error('Error issuing book:', error);
    return { success: false, error: error.message };
  }
});

// IPC to return a book
ipcMain.handle('return-book', async (event, { studentId, bookIsbn }) => {
  try {
    const book = db.prepare('SELECT id FROM books WHERE isbn = ?').get(bookIsbn);
    if (!book) return { success: false, error: 'Book not found in library.' };

    const returnDate = new Date().toISOString();
    
    const transaction = db.prepare(`
      SELECT id FROM transactions 
      WHERE student_id = ? AND book_id = ? AND return_date IS NULL
      ORDER BY issue_date DESC LIMIT 1
    `).get(studentId, book.id);

    if (!transaction) return { success: false, error: 'No active issue found for this student and book.' };

    const updateStmt = db.prepare(`
      UPDATE transactions SET return_date = ? WHERE id = ?
    `);
    updateStmt.run(returnDate, transaction.id);
    return { success: true };
  } catch (error) {
    console.error('Error returning book:', error);
    return { success: false, error: error.message };
  }
});

// IPC to get all transactions
ipcMain.handle('get-transactions', () => {
  try {
    return db.prepare(`
      SELECT t.*, b.title as book_title 
      FROM transactions t 
      JOIN books b ON t.book_id = b.id 
      ORDER BY t.issue_date DESC
    `).all();
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return [];
  }
});

// IPC for Backup (Export DB)

ipcMain.handle('export-database', async () => {
  const { dialog } = require('electron');
  const fs = require('fs');
  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'library.db');

  const { filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Backup Database',
    defaultPath: 'library_backup.db',
    filters: [{ name: 'SQLite Database', extensions: ['db', 'sqlite'] }]
  });

  if (filePath) {
    try {
      fs.copyFileSync(dbPath, filePath);
      return { success: true, path: filePath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { success: false, error: 'Cancelled' };
});

// IPC for CSV Export
ipcMain.handle('export-csv', async () => {
  const { dialog } = require('electron');
  const fs = require('fs');
  
  const { filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Transactions as CSV',
    defaultPath: 'transactions_export.csv',
    filters: [{ name: 'CSV File', extensions: ['csv'] }]
  });

  if (filePath) {
    try {
      const transactions = db.prepare(`
        SELECT t.id, t.student_id, t.student_name, b.title as book_title, t.issue_date, t.due_date, t.return_date, t.fine
        FROM transactions t 
        JOIN books b ON t.book_id = b.id
      `).all();

      let csv = 'Transaction ID,Student ID,Student Name,Book Title,Issue Date,Due Date,Return Date,Fine\n';
      transactions.forEach(t => {
        csv += `${t.id},${t.student_id},"${t.student_name}","${t.book_title}",${t.issue_date},${t.due_date},${t.return_date || 'Not Returned'},${t.fine}\n`;
      });

      fs.writeFileSync(filePath, csv);
      return { success: true, path: filePath };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { success: false, error: 'Cancelled' };
});

// IPC for Offline PaddleOCR — spawns Python ONLY when called, kills after done
ipcMain.handle('process-smart-ocr', async (event, base64Image) => {
  return new Promise((resolve) => {
    const { spawn } = require('child_process');
    
    let scriptPath = path.join(__dirname, 'ocr.py');
    if (scriptPath.includes('app.asar')) {
      scriptPath = scriptPath.replace('app.asar', 'app.asar.unpacked');
    }

    // Use pre-resolved python path from startup
    const localPythonExe = global._ocrPythonExe || 'python3';

    const pythonProcess = spawn(localPythonExe, [scriptPath]);
    
    let resultData = '';
    
    // Kill process if it hangs for more than 30 seconds
    const killTimer = setTimeout(() => {
      pythonProcess.kill();
      resolve({ success: false, error: 'OCR timed out after 30 seconds' });
    }, 30000);

    pythonProcess.stdout.on('data', (data) => {
      resultData += data.toString();
    });
    
    pythonProcess.stderr.on('data', (data) => {
      console.error(`Python stderr: ${data}`);
    });
    
    pythonProcess.on('close', (code) => {
      clearTimeout(killTimer);
      try {
        let jsonStr = resultData;
        if (resultData.includes('---JSON_START---')) {
          const match = resultData.match(/---JSON_START---\s*([\s\S]*?)\s*---JSON_END---/);
          if (match) {
            jsonStr = match[1];
          }
        }
        const parsed = JSON.parse(jsonStr);
        
        // --- Apply Auto-Correction Dictionary ---
        if (parsed.success && parsed.data) {
          try {
            const corrections = db.prepare('SELECT wrong_text, correct_text FROM ocr_dictionary').all();
            corrections.forEach(({ wrong_text, correct_text }) => {
              if (parsed.data.studentName && parsed.data.studentName.includes(wrong_text)) {
                parsed.data.studentName = parsed.data.studentName.split(wrong_text).join(correct_text);
              }
              if (parsed.data.studentId && parsed.data.studentId.includes(wrong_text)) {
                parsed.data.studentId = parsed.data.studentId.split(wrong_text).join(correct_text);
              }
            });
          } catch (dictErr) {
             console.error('Error applying OCR dictionary:', dictErr);
          }
        }

        resolve(parsed);
      } catch (err) {
        console.error("Failed to parse Python OCR output:", resultData);
        resolve({ success: false, error: 'Python OCR output parse error: ' + err.message, raw: resultData });
      }
    });

    // Handle EPIPE: Python crashed before reading our data (likely OOM)
    let epipeResolved = false;
    pythonProcess.stdin.on('error', (err) => {
      console.error('Failed to write to python stdin (process likely crashed):', err.code);
      if (!epipeResolved) {
        epipeResolved = true;
        clearTimeout(killTimer);
        resolve({ success: false, error: 'Python OCR process crashed (possibly out of memory). Try switching to Tesseract WASM in Settings.' });
      }
    });

    // Send image to Python script via stdin
    pythonProcess.stdin.write(base64Image);
    pythonProcess.stdin.end();
  });
});

// IPC to save OCR manual correction for machine learning
ipcMain.handle('save-ocr-correction', async (event, { wrongText, correctText }) => {
  if (!wrongText || !correctText || wrongText.trim() === correctText.trim()) return { success: false };
  try {
    const insertStmt = db.prepare('INSERT OR IGNORE INTO ocr_dictionary (wrong_text, correct_text) VALUES (?, ?)');
    insertStmt.run(wrongText.trim(), correctText.trim());
    
    // If it exists but we want to update it (Optional, but IGNORE is safer to avoid looping corrections)
    const updateStmt = db.prepare('UPDATE ocr_dictionary SET correct_text = ? WHERE wrong_text = ?');
    updateStmt.run(correctText.trim(), wrongText.trim());

    return { success: true };
  } catch (error) {
    console.error('Error saving OCR correction:', error);
    return { success: false, error: error.message };
  }
});

