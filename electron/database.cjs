const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

function setupDatabase() {
  // Get AppData path (e.g., C:\Users\Username\AppData\Roaming\offline-library)
  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'library.db');

  console.log('Database path:', dbPath);

  // Initialize SQLite database
  const db = new Database(dbPath, { verbose: console.log });
  
  // Enable foreign keys
  db.pragma('foreign_keys = ON');

  // Create tables if they do not exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      pin TEXT NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT UNIQUE,
      quantity INTEGER NOT NULL DEFAULT 1,
      cover_image TEXT
    );
    
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT NOT NULL,
      student_name TEXT NOT NULL,
      book_id INTEGER NOT NULL,
      issue_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      return_date TEXT,
      fine INTEGER DEFAULT 0,
      FOREIGN KEY(book_id) REFERENCES books(id)
    );
    
    CREATE TABLE IF NOT EXISTS ocr_dictionary (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wrong_text TEXT UNIQUE NOT NULL,
      correct_text TEXT NOT NULL
    );
  `);

  // Auto-setup: Insert default admin if no users exist
  const checkAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!checkAdmin) {
    // Default PIN is 1234. We store as plain text here for offline simplicity, 
    // but we can hash it if required.
    db.prepare('INSERT INTO users (username, pin) VALUES (?, ?)').run('admin', '1234');
    console.log('Default admin user created. Username: admin, PIN: 1234');
  }

  return db;
}

module.exports = { setupDatabase };
