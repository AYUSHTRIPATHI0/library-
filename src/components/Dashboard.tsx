import { useState, useEffect } from 'react';
import { BookCopy, Users, AlertCircle, FileSpreadsheet, HardDrive, RefreshCw } from 'lucide-react';

const ipcRenderer = (window as any).require ? (window as any).require('electron').ipcRenderer : { invoke: async () => ({ totalBooks: 0, issuedBooks: 0, overdueBooks: 0, recentTransactions: [], success: true, path: '' }) };

interface Transaction {
  id: number;
  student_id: string;
  student_name: string;
  book_title: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine: number;
}

interface DashboardStats {
  totalBooks: number;
  issuedBooks: number;
  overdueBooks: number;
  recentTransactions: Transaction[];
}

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalBooks: 0,
    issuedBooks: 0,
    overdueBooks: 0,
    recentTransactions: []
  });
  const [isLoading, setIsLoading] = useState(true);

  const loadStats = async () => {
    setIsLoading(true);
    try {
      const data = await ipcRenderer.invoke('get-dashboard-stats');
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats', error);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleExportDB = async () => {
    const result = await ipcRenderer.invoke('export-database');
    if (result.success) {
      alert(`Database successfully backed up to:\n${result.path}`);
    } else if (result.error !== 'Cancelled') {
      alert('Error exporting database: ' + result.error);
    }
  };

  const handleExportCSV = async () => {
    const result = await ipcRenderer.invoke('export-csv');
    if (result.success) {
      alert(`CSV exported successfully to:\n${result.path}`);
    } else if (result.error !== 'Cancelled') {
      alert('Error exporting CSV: ' + result.error);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col gap-8 p-2">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-3">
            Dashboard Overview
          </h2>
          <p className="text-gray-600 dark:text-gray-300 mt-1 font-medium">Welcome back. Here's what's happening in your library today.</p>
        </div>
        <button 
          onClick={loadStats} 
          className="p-3 glass rounded-2xl hover:bg-primary/10 transition-all shadow-sm cursor-pointer"
          title="Refresh Data"
        >
          <RefreshCw className={`w-5 h-5 text-gray-700 dark:text-gray-200 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass p-7 rounded-[28px] relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/10 rounded-full blur-2xl group-hover:bg-primary/20 transition-all"></div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <h3 className="text-gray-600 dark:text-gray-300 font-semibold text-sm mb-2">Total Books Available</h3>
              <p className="text-5xl font-extrabold text-gray-900 dark:text-white tracking-tight">{stats.totalBooks}</p>
            </div>
            <div className="bg-primary/10 p-3.5 rounded-2xl">
              <BookCopy className="w-8 h-8 text-primary" />
            </div>
          </div>
        </div>
        
        <div className="glass p-7 rounded-[28px] relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all"></div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <h3 className="text-gray-600 dark:text-gray-300 font-semibold text-sm mb-2">Books Issued</h3>
              <p className="text-5xl font-extrabold text-gray-900 dark:text-white tracking-tight">{stats.issuedBooks}</p>
            </div>
            <div className="bg-amber-500/10 p-3.5 rounded-2xl">
              <Users className="w-8 h-8 text-amber-500" />
            </div>
          </div>
        </div>

        <div className="glass p-7 rounded-[28px] relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-rose-500/10 rounded-full blur-2xl group-hover:bg-rose-500/20 transition-all"></div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <h3 className="text-gray-600 dark:text-gray-300 font-semibold text-sm mb-2">Overdue Returns</h3>
              <p className="text-5xl font-extrabold text-gray-900 dark:text-white tracking-tight">{stats.overdueBooks}</p>
            </div>
            <div className="bg-rose-500/10 p-3.5 rounded-2xl">
              <AlertCircle className="w-8 h-8 text-rose-500" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
        
        {/* Recent Transactions */}
        <div className="lg:col-span-2 glass rounded-[28px] p-7 flex flex-col">
          <h3 className="text-xl font-bold mb-6 text-gray-900 dark:text-white">Recent Transactions</h3>
          <div className="flex-1 overflow-y-auto pr-2">
            {stats.recentTransactions.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400">
                <p className="font-medium">No recent activity recorded.</p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {stats.recentTransactions.map(tx => (
                  <div key={tx.id} className="bg-white/50 dark:bg-slate-800/50 p-4 rounded-2xl flex justify-between items-center border border-gray-200/50 dark:border-gray-700/50 hover:shadow-md transition-all">
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">{tx.student_name} <span className="text-sm font-medium text-gray-500 dark:text-gray-400">({tx.student_id})</span></p>
                      <p className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-2 mt-1 font-medium">
                        <BookCopy className="w-4 h-4 text-primary"/> {tx.book_title}
                      </p>
                    </div>
                    <div className="text-right">
                      {tx.return_date ? (
                        <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 px-3 py-1 rounded-full text-xs font-bold">Returned</span>
                      ) : (
                        <span className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 px-3 py-1 rounded-full text-xs font-bold">Issued</span>
                      )}
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 font-medium">Issued: {new Date(tx.issue_date).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Data Management & Export */}
        <div className="glass p-7 rounded-[28px] flex flex-col">
          <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">Offline Backups</h3>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 font-medium leading-relaxed">
            Since this system operates 100% offline, routinely export backups to a USB drive or secure folder to prevent data loss.
          </p>
          
          <div className="space-y-4 mt-auto">
            <button 
              onClick={handleExportDB}
              className="w-full bg-indigo-50/80 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-900 dark:text-indigo-200 font-semibold py-4 px-4 rounded-2xl transition-all flex items-center gap-4 text-left cursor-pointer shadow-sm hover:shadow-md"
            >
              <div className="bg-white dark:bg-slate-800 p-2.5 rounded-xl shadow-sm">
                <HardDrive className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="text-base font-bold">Export Raw Database</p>
                <p className="text-xs opacity-75 font-normal">Creates a copy of the .db file</p>
              </div>
            </button>

            <button 
              onClick={handleExportCSV}
              className="w-full bg-emerald-50/80 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 font-semibold py-4 px-4 rounded-2xl transition-all flex items-center gap-4 text-left cursor-pointer shadow-sm hover:shadow-md"
            >
              <div className="bg-white dark:bg-slate-800 p-2.5 rounded-xl shadow-sm">
                <FileSpreadsheet className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-base font-bold">Export Transactions (CSV)</p>
                <p className="text-xs opacity-75 font-normal">Download for Excel / Sheets</p>
              </div>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
