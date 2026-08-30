import { useEffect, useState } from 'react';
const { ipcRenderer } = (window as any).require('electron');

interface Transaction {
  id: number;
  book_id: number;
  book_title: string;
  student_id: string;
  student_name: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine: number;
}

export function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    try {
      const data = await ipcRenderer.invoke('get-transactions');
      setTransactions(data);
    } catch (error) {
      console.error("Failed to fetch transactions", error);
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = async () => {
    const result = await ipcRenderer.invoke('export-csv');
    if (result.success) {
      alert(`Transactions exported successfully to ${result.path}`);
    } else if (result.error !== 'Cancelled') {
      alert(`Failed to export: ${result.error}`);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col gap-6 p-2">
      <div className="flex justify-between items-center mb-2">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white">Transaction History</h2>
          <p className="text-gray-600 dark:text-gray-300 mt-1 font-medium text-sm">Full log of all book issues, returns, and overdue fines.</p>
        </div>
        <button 
          onClick={exportCSV}
          className="btn-gradient px-5 py-3 rounded-2xl text-sm font-bold shadow-lg flex items-center gap-2 cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          Export CSV
        </button>
      </div>

      <div className="glass rounded-[28px] overflow-hidden flex-1 flex flex-col shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-gray-500 font-medium">Loading transactions...</div>
        ) : (
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white/40 dark:bg-slate-900/40 border-b border-gray-200/60 dark:border-gray-800">
                  <th className="p-4 px-6 text-xs font-extrabold tracking-wider uppercase text-gray-700 dark:text-gray-300">Student ID</th>
                  <th className="p-4 px-6 text-xs font-extrabold tracking-wider uppercase text-gray-700 dark:text-gray-300">Student Name</th>
                  <th className="p-4 px-6 text-xs font-extrabold tracking-wider uppercase text-gray-700 dark:text-gray-300">Book Title</th>
                  <th className="p-4 px-6 text-xs font-extrabold tracking-wider uppercase text-gray-700 dark:text-gray-300">Issue Date</th>
                  <th className="p-4 px-6 text-xs font-extrabold tracking-wider uppercase text-gray-700 dark:text-gray-300">Status</th>
                  <th className="p-4 px-6 text-xs font-extrabold tracking-wider uppercase text-gray-700 dark:text-gray-300">Fine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/40 dark:divide-gray-800/60">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-gray-400 font-medium">No transactions recorded yet.</td>
                  </tr>
                ) : (
                  transactions.map(t => {
                    const isOverdue = !t.return_date && new Date(t.due_date) < new Date();
                    return (
                      <tr key={t.id} className="hover:bg-white/50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="p-4 px-6 text-sm font-bold text-gray-900 dark:text-white">{t.student_id}</td>
                        <td className="p-4 px-6 text-sm font-semibold text-gray-800 dark:text-gray-200">{t.student_name}</td>
                        <td className="p-4 px-6 text-sm font-semibold text-gray-800 dark:text-gray-200">{t.book_title}</td>
                        <td className="p-4 px-6 text-sm font-medium text-gray-600 dark:text-gray-400">{new Date(t.issue_date).toLocaleDateString()}</td>
                        <td className="p-4 px-6">
                          {t.return_date ? (
                            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-full text-xs font-bold">Returned</span>
                          ) : isOverdue ? (
                            <span className="px-3 py-1 bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 rounded-full text-xs font-bold">Overdue</span>
                          ) : (
                            <span className="px-3 py-1 bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 rounded-full text-xs font-bold">Issued</span>
                          )}
                        </td>
                        <td className="p-4 px-6 text-sm font-bold text-gray-900 dark:text-white">₹{t.fine || 0}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
