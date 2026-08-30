import { useState } from 'react';
import { Layout } from './components/Layout';

import { Dashboard } from './components/Dashboard';
import { ManageBooks } from './components/ManageBooks';



import { IssueReturn } from './components/IssueReturn';
import { Transactions } from './components/Transactions';
import { Settings } from './components/Settings';

function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard': return <Dashboard />;
      case 'books': return <ManageBooks />;
      case 'issue': return <IssueReturn />;
      case 'transactions': return <Transactions />;
      case 'settings': return <Settings />;
      default: return <Dashboard />;
    }
  };

  return (
    <Layout currentTab={currentTab} setCurrentTab={setCurrentTab}>
      {renderContent()}
    </Layout>
  );
}

export default App;
