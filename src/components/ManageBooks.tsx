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
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col gap-6 p-2">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-3">
            <BookOpen className="text-primary w-8 h-8" />
            Manage Books
          </h2>
          <p className="text-gray-600 dark:text-gray-300 mt-1 font-medium">Add new books or remove existing ones from the library inventory.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full min-h-0">
        
        {/* Add Book Form */}
        <div className="glass p-7 rounded-[28px] h-fit">
          <h3 className="text-xl font-bold mb-5 text-gray-900 dark:text-white">Add New Book</h3>
          <form onSubmit={handleAddBook} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">Book Title *</label>
              <input 
                type="text" required
                className="premium-input"
                value={title} onChange={e => setTitle(e.target.value)}
                placeholder="e.g. The Great Gatsby"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">Author Name *</label>
              <input 
                type="text" required
                className="premium-input"
                value={author} onChange={e => setAuthor(e.target.value)}
                placeholder="e.g. F. Scott Fitzgerald"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">ISBN Number</label>
              <input 
                type="text" 
                className="premium-input"
                value={isbn} onChange={e => setIsbn(e.target.value)}
                placeholder="e.g. 9780743273565"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">Stock Quantity *</label>
              <input 
                type="number" min="1" required
                className="premium-input"
                value={quantity} onChange={e => setQuantity(Number(e.target.value))}
              />
            </div>
            <button 
              type="submit"
              className="w-full btn-gradient py-3.5 rounded-2xl flex justify-center items-center gap-2 mt-4 text-base font-bold shadow-lg"
            >
              <Plus className="w-5 h-5" />
              Save Book
            </button>
          </form>
        </div>

        {/* Book List */}
        <div className="lg:col-span-2 glass rounded-[28px] flex flex-col overflow-hidden">
          <div className="p-5 border-b border-gray-200/60 dark:border-gray-800">
            <div className="relative">
              <Search className="w-5 h-5 absolute left-4 top-3.5 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search by title, author, or ISBN..." 
                className="premium-input pl-12"
                value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-5">
            {filteredBooks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400">
                <BookOpen className="w-12 h-12 mb-3 opacity-30 text-primary" />
                <p className="font-medium text-base">No books found matching your query.</p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredBooks.map(book => (
                  <div key={book.id} className="bg-white/60 dark:bg-slate-800/60 p-5 rounded-2xl flex items-center justify-between border border-gray-200/60 dark:border-gray-700/60 hover:shadow-md transition-all">
                    <div>
                      <h4 className="font-extrabold text-gray-900 dark:text-white text-base">{book.title}</h4>
                      <p className="text-sm text-gray-600 dark:text-gray-300 font-medium mt-0.5">{book.author}</p>
                      <div className="flex gap-3 mt-2 text-xs font-bold">
                        <span className="bg-primary/10 text-primary px-3 py-1 rounded-full border border-primary/20">
                          Qty: {book.quantity}
                        </span>
                        {book.isbn && (
                          <span className="bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-full text-gray-700 dark:text-gray-300">
                            ISBN: {book.isbn}
                          </span>
                        )}
                      </div>
                    </div>
                    <button 
                      onClick={() => handleDeleteBook(book.id)}
                      className="p-3 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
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
