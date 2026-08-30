import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Search, BookOpen } from 'lucide-react';

const { ipcRenderer } = (window as any).require('electron');

interface Book {
  id: number;
  title: string;
  author: string;
  isbn: string;
  quantity: number;
}

export function ManageBooks() {
  const [books, setBooks] = useState<Book[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form State
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [isbn, setIsbn] = useState('');
  const [quantity, setQuantity] = useState(1);

  const loadBooks = async () => {
    try {
      const data = await ipcRenderer.invoke('get-books');
      setBooks(data);
    } catch (error) {
      console.error('Failed to load books', error);
    }
  };

  useEffect(() => {
    loadBooks();
  }, []);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !author) return;

    const newBook = { title, author, isbn, quantity };
    const result = await ipcRenderer.invoke('add-book', newBook);
    
    if (result.success) {
      setTitle('');
      setAuthor('');
      setIsbn('');
      setQuantity(1);
      loadBooks();
    } else {
      alert('Error adding book: ' + result.error);
    }
  };

  const handleDeleteBook = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this book?')) return;
    
    const result = await ipcRenderer.invoke('delete-book', id);
    if (result.success) {
      loadBooks();
    } else {
      alert('Error deleting book: ' + result.error);
    }
  };

  const filteredBooks = books.filter(b => 
    b.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    b.author.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (b.isbn && b.isbn.includes(searchTerm))
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col gap-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-3">
            <BookOpen className="text-primary w-8 h-8" />
            Manage Books
          </h2>
          <p className="text-gray-500 mt-1">Add new books or remove existing ones from the library.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full min-h-0">
        
        {/* Add Book Form */}
        <div className="glass p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 h-fit">
          <h3 className="text-xl font-semibold mb-4 text-gray-800 dark:text-gray-200">Add New Book</h3>
          <form onSubmit={handleAddBook} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
              <input 
                type="text" required
                className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                value={title} onChange={e => setTitle(e.target.value)}
                placeholder="e.g. The Great Gatsby"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Author *</label>
              <input 
                type="text" required
                className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                value={author} onChange={e => setAuthor(e.target.value)}
                placeholder="e.g. F. Scott Fitzgerald"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">ISBN</label>
              <input 
                type="text" 
                className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                value={isbn} onChange={e => setIsbn(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Quantity *</label>
              <input 
                type="number" min="1" required
                className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                value={quantity} onChange={e => setQuantity(Number(e.target.value))}
              />
            </div>
            <button 
              type="submit"
              className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2.5 rounded-lg transition-colors flex justify-center items-center gap-2 mt-2 shadow-md shadow-primary/20"
            >
              <Plus className="w-5 h-5" />
              Save Book
            </button>
          </form>
        </div>

        {/* Book List */}
        <div className="lg:col-span-2 glass rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-gray-200/50 dark:border-gray-800/50">
            <div className="relative">
              <Search className="w-5 h-5 absolute left-3 top-2.5 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search by title, author, or ISBN..." 
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white/50 dark:bg-slate-800/50 focus:ring-2 focus:ring-primary outline-none transition-all"
                value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4">
            {filteredBooks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-500">
                <BookOpen className="w-12 h-12 mb-3 opacity-20" />
                <p>No books found.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBooks.map(book => (
                  <div key={book.id} className="bg-white/60 dark:bg-slate-800/60 p-4 rounded-xl flex items-center justify-between border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow">
                    <div>
                      <h4 className="font-semibold text-gray-900 dark:text-gray-100">{book.title}</h4>
                      <p className="text-sm text-gray-500">{book.author}</p>
                      <div className="flex gap-4 mt-2 text-xs font-medium">
                        <span className="bg-gray-100 dark:bg-slate-700 px-2 py-1 rounded text-gray-600 dark:text-gray-300">
                          Qty: {book.quantity}
                        </span>
                        {book.isbn && (
                          <span className="bg-gray-100 dark:bg-slate-700 px-2 py-1 rounded text-gray-600 dark:text-gray-300">
                            ISBN: {book.isbn}
                          </span>
                        )}
                      </div>
                    </div>
                    <button 
                      onClick={() => handleDeleteBook(book.id)}
                      className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                      title="Delete Book"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
