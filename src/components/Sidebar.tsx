import { Home, BookOpen, UserPlus, FileText, Settings, Library } from 'lucide-react';

export function Sidebar({ currentTab, setCurrentTab }: { currentTab: string, setCurrentTab: (tab: string) => void }) {
  const menuItems = [
    { id: 'dashboard', icon: Home, label: 'Dashboard' },
    { id: 'books', icon: BookOpen, label: 'Manage Books' },
    { id: 'issue', icon: UserPlus, label: 'Issue / Return' },
    { id: 'transactions', icon: FileText, label: 'Transactions' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <aside className="w-64 h-full glass flex flex-col border-r shadow-lg relative">
      {/* Draggable Titlebar region for Frameless window */}
      <div className="h-10 w-full titlebar-drag-region absolute top-0 left-0"></div>

      <div className="p-6 mt-10 flex items-center gap-3 border-b border-gray-200/20">
        <div className="bg-primary/10 p-2 rounded-xl">
          <Library className="w-8 h-8 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-800 dark:text-gray-100">LibraryPro</h1>
          <p className="text-xs text-gray-500">Offline Edition</p>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-2 mt-4 overflow-y-auto">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setCurrentTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 no-select ${
              currentTab === item.id 
                ? 'bg-primary text-white shadow-md shadow-primary/20 scale-[1.02]' 
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800/50'
            }`}
          >
            <item.icon className="w-5 h-5" />
            {item.label}
          </button>
        ))}
      </nav>

      {/* Developer Branding */}
      <div className="p-4 border-t border-gray-200/20 mt-auto bg-gradient-to-t from-gray-50 to-transparent dark:from-gray-900">
        <div className="flex flex-col items-center justify-center gap-1 text-center">
          <p className="text-xs text-gray-500 font-medium">Developed by Ayush Tripathi</p>
          <a 
            href="https://sitekraft.dev" 
            className="text-xs text-primary hover:underline flex items-center gap-1"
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
