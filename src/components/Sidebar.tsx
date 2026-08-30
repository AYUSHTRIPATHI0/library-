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
    <aside className="w-[280px] h-full glass flex flex-col relative border-r-0 border-white/20 dark:border-white/5 z-10 shadow-2xl">
      {/* Draggable Titlebar region for Frameless window */}
      <div className="h-10 w-full titlebar-drag-region absolute top-0 left-0"></div>

      <div className="p-8 pt-12 flex flex-col items-center gap-3">
        <div className="bg-gradient-to-br from-primary to-accent p-3 rounded-2xl shadow-lg shadow-primary/30">
          <Library className="w-8 h-8 text-white" />
        </div>
        <div className="text-center mt-2">
          <h1 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-300">LibraryPro</h1>
          <p className="text-xs text-primary font-medium tracking-wide uppercase mt-1">Offline Edition</p>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1 mt-4 overflow-y-auto">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setCurrentTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-[15px] font-medium transition-all duration-300 no-select ${
              currentTab === item.id 
                ? 'bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/25 scale-[1.02]' 
                : 'text-gray-600 hover:bg-white/60 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200'
            }`}
          >
            <item.icon className={`w-5 h-5 ${currentTab === item.id ? 'text-white' : 'text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-300'}`} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-6 mt-auto">
        {/* Theme Toggle */}
        <button 
          onClick={() => setIsDark(!isDark)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/40 dark:bg-black/20 hover:bg-white/60 dark:hover:bg-black/40 transition-colors border border-white/50 dark:border-white/5 text-sm font-medium text-gray-700 dark:text-gray-300 mb-6"
        >
          <span className="flex items-center gap-2">
            {isDark ? <Moon className="w-4 h-4 text-primary" /> : <Sun className="w-4 h-4 text-accent" />}
            {isDark ? 'Dark Mode' : 'Light Mode'}
          </span>
          <div className={`w-8 h-4 rounded-full p-0.5 transition-colors ${isDark ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-700'}`}>
            <div className={`w-3 h-3 rounded-full bg-white transition-transform ${isDark ? 'translate-x-4' : 'translate-x-0'}`} />
          </div>
        </button>

        {/* Developer Branding */}
        <div className="flex flex-col items-center justify-center gap-1 text-center bg-white/30 dark:bg-black/20 p-4 rounded-2xl border border-white/40 dark:border-white/5">
          <p className="text-[11px] text-gray-500 font-medium">Developed by Ayush Tripathi</p>
          <a 
            href="https://sitekraft.dev" 
            className="text-[11px] text-primary hover:text-accent transition-colors flex items-center gap-1 font-semibold"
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
