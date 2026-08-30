import React from 'react';
import { Sidebar } from './Sidebar';

interface LayoutProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  children: React.ReactNode;
}

export function Layout({ currentTab, setCurrentTab, children }: LayoutProps) {
  return (
    <div className="flex h-screen w-full bg-gray-50 dark:bg-slate-900 overflow-hidden">
      <Sidebar currentTab={currentTab} setCurrentTab={setCurrentTab} />
      
      <main className="flex-1 h-full flex flex-col overflow-hidden relative">
        {/* Titlebar drag region for the top of the main window so the user can drag it */}
        <div className="h-10 w-full titlebar-drag-region shrink-0 bg-transparent absolute top-0 left-0 z-50 pointer-events-none"></div>
        
        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-8 mt-6">
          <div className="max-w-7xl mx-auto h-full">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
