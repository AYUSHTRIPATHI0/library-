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
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col gap-8">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-3">
            Dashboard Overview
          </h2>
          <p className="text-gray-500 mt-1">Welcome back. Here's what's happening in your library today.</p>
        </div>
        <button 
          onClick={loadStats} 
          className="p-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors shadow-sm"
          title="Refresh Data"
        >
          <RefreshCw className={`w-5 h-5 text-gray-600 dark:text-gray-300 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/10 rounded-full blur-2xl group-hover:bg-primary/20 transition-all"></div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <h3 className="text-gray-500 font-medium mb-1">Total Books Available</h3>
              <p className="text-5xl font-bold text-gray-800 dark:text-gray-100">{stats.totalBooks}</p>
            </div>
            <div className="bg-primary/10 p-3 rounded-2xl">
              <BookCopy className="w-8 h-8 text-primary" />
            </div>
          </div>
        </div>
        
        <div className="glass p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-orange-500/10 rounded-full blur-2xl group-hover:bg-orange-500/20 transition-all"></div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <h3 className="text-gray-500 font-medium mb-1">Books Issued</h3>
              <p className="text-5xl font-bold text-gray-800 dark:text-gray-100">{stats.issuedBooks}</p>
            </div>
            <div className="bg-orange-500/10 p-3 rounded-2xl">
              <Users className="w-8 h-8 text-orange-500" />
            </div>
          </div>
        </div>

        <div className="glass p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden group">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-red-500/10 rounded-full blur-2xl group-hover:bg-red-500/20 transition-all"></div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <h3 className="text-gray-500 font-medium mb-1">Overdue Returns</h3>
              <p className="text-5xl font-bold text-gray-800 dark:text-gray-100">{stats.overdueBooks}</p>
            </div>
            <div className="bg-red-500/10 p-3 rounded-2xl">
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
        
        {/* Recent Transactions */}
        <div className="lg:col-span-2 glass rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 p-6 flex flex-col">
          <h3 className="text-xl font-semibold mb-6 text-gray-800 dark:text-gray-200">Recent Transactions</h3>
          <div className="flex-1 overflow-y-auto pr-2">
            {stats.recentTransactions.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400">
                <p>No recent activity.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {stats.recentTransactions.map(tx => (
                  <div key={tx.id} className="bg-white/50 dark:bg-slate-800/50 p-4 rounded-2xl flex justify-between items-center border border-gray-100 dark:border-gray-700">
                    <div>
                      <p className="font-semibold text-gray-800 dark:text-gray-200">{tx.student_name} <span className="text-sm font-normal text-gray-500">({tx.student_id})</span></p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2 mt-1">
                        <BookCopy className="w-3 h-3"/> {tx.book_title}
                      </p>
                    </div>
                    <div className="text-right">
                      {tx.return_date ? (
                        <span className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-3 py-1 rounded-full text-xs font-medium">Returned</span>
                      ) : (
                        <span className="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 px-3 py-1 rounded-full text-xs font-medium">Issued</span>
                      )}
                      <p className="text-xs text-gray-500 mt-2">Issued: {new Date(tx.issue_date).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Data Management & Export */}
        <div className="glass p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800">
          <h3 className="text-xl font-semibold mb-6 text-gray-800 dark:text-gray-200">Offline Backups</h3>
          <p className="text-sm text-gray-500 mb-8">
            Since this system operates entirely offline, it is critical to routinely export and backup your database to a USB drive or secure folder.
          </p>
          
          <div className="space-y-4">
            <button 
              onClick={handleExportDB}
              className="w-full bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-medium py-4 px-4 rounded-2xl transition-colors flex items-center gap-4 text-left"
            >
              <div className="bg-white dark:bg-slate-800 p-2 rounded-xl shadow-sm">
                <HardDrive className="w-6 h-6" />
              </div>
              <div>
                <p className="text-base">Export Raw Database</p>
                <p className="text-xs opacity-70">Creates a copy of the .db file</p>
              </div>
            </button>

            <button 
              onClick={handleExportCSV}
              className="w-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-medium py-4 px-4 rounded-2xl transition-colors flex items-center gap-4 text-left"
            >
              <div className="bg-white dark:bg-slate-800 p-2 rounded-xl shadow-sm">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <p className="text-base">Export Transactions (CSV)</p>
                <p className="text-xs opacity-70">Download for Excel / Sheets</p>
              </div>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
