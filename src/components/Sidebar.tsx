import { useState, useEffect } from 'react';
import { Home, BookOpen, UserPlus, FileText, Settings, Library, Moon, Sun } from 'lucide-react';

export function Sidebar({ currentTab, setCurrentTab }: { currentTab: string, setCurrentTab: (tab: string) => void }) {
  const [isDark, setIsDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const menuItems = [
    { id: 'dashboard', icon: Home, label: 'Dashboard' },
    { id: 'books', icon: BookOpen, label: 'Manage Books' },
    { id: 'issue', icon: UserPlus, label: 'Issue / Return' },
    { id: 'transactions', icon: FileText, label: 'Transactions' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <aside className="w-[280px] h-full glass flex flex-col relative z-10 shadow-2xl">
      {/* Draggable Titlebar region for Frameless window */}
      <div className="h-10 w-full titlebar-drag-region absolute top-0 left-0"></div>

      <div className="p-8 pt-12 flex flex-col items-center gap-3">
        <div className="bg-gradient-to-br from-primary to-accent p-3.5 rounded-2xl shadow-lg shadow-primary/30">
          <Library className="w-8 h-8 text-white" />
        </div>
        <div className="text-center mt-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">LibraryPro</h1>
          <p className="text-xs text-primary dark:text-accent font-semibold tracking-wider uppercase mt-1">Offline Edition</p>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1.5 mt-2 overflow-y-auto">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setCurrentTab(item.id)}
            className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-[15px] font-semibold transition-all duration-300 no-select cursor-pointer ${
              currentTab === item.id 
                ? 'bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/30 scale-[1.02]' 
                : 'text-gray-700 dark:text-gray-300 hover:bg-primary/10 hover:text-primary dark:hover:bg-primary/20 dark:hover:text-white'
            }`}
          >
            <item.icon className={`w-5 h-5 ${currentTab === item.id ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-6 mt-auto space-y-4">
        {/* Theme Toggle */}
        <button 
          onClick={() => setIsDark(!isDark)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/60 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 transition-all border border-gray-200 dark:border-gray-700 text-sm font-semibold text-gray-800 dark:text-gray-100 shadow-sm cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            {isDark ? <Moon className="w-4 h-4 text-primary" /> : <Sun className="w-4 h-4 text-amber-500" />}
            {isDark ? 'Dark Mode' : 'Light Mode'}
          </span>
          <div className={`w-9 h-5 rounded-full p-0.5 transition-colors ${isDark ? 'bg-primary' : 'bg-gray-300'}`}>
            <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform ${isDark ? 'translate-x-4' : 'translate-x-0'}`} />
          </div>
        </button>

        {/* Developer Branding */}
        <div className="flex flex-col items-center justify-center gap-1 text-center bg-white/40 dark:bg-slate-900/40 p-4 rounded-2xl border border-gray-200/60 dark:border-gray-800">
          <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">Developed by Ayush Tripathi</p>
          <a 
            href="https://sitekraft.dev" 
            className="text-[12px] text-primary dark:text-accent hover:underline transition-colors flex items-center gap-1 font-bold"
            target="_blank" 
            rel="noopener noreferrer"
          >
            sitekraft.dev
          </a>
        </div>
      </div>
    </aside>
  );
}
