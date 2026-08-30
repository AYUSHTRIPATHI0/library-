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
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold text-gray-800 dark:text-gray-100">Transaction History</h2>
        <button 
          onClick={exportCSV}
          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium shadow-md transition-colors flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          Export CSV
        </button>
      </div>

      <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-2xl shadow-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading transactions...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                  <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Student ID</th>
                  <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Student Name</th>
                  <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Book Title</th>
                  <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Issue Date</th>
                  <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Status</th>
                  <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Fine</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-gray-500">No transactions recorded yet.</td>
                  </tr>
                ) : (
                  transactions.map(t => {
                    const isOverdue = !t.return_date && new Date(t.due_date) < new Date();
                    return (
                      <tr key={t.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="p-4 text-sm font-medium text-gray-900 dark:text-gray-100">{t.student_id}</td>
                        <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{t.student_name}</td>
                        <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{t.book_title}</td>
                        <td className="p-4 text-sm text-gray-600 dark:text-gray-300">{new Date(t.issue_date).toLocaleDateString()}</td>
                        <td className="p-4">
                          {t.return_date ? (
                            <span className="px-2 py-1 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded-md text-xs font-medium">Returned</span>
                          ) : isOverdue ? (
                            <span className="px-2 py-1 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 rounded-md text-xs font-medium">Overdue</span>
                          ) : (
                            <span className="px-2 py-1 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 rounded-md text-xs font-medium">Issued</span>
                          )}
                        </td>
                        <td className="p-4 text-sm text-gray-600 dark:text-gray-300">₹{t.fine || 0}</td>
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
