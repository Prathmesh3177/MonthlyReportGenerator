import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import Titlebar from './components/Titlebar';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Timeline from './pages/Timeline';
import Calendar from './pages/Calendar';
import Search from './pages/Search';
import Templates from './pages/Templates';
import TemplateDesigner from './pages/TemplateDesigner';
import ReportEditor from './pages/ReportEditor';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import { ToastProvider } from './components/ToastContext';
import ErrorBoundary from './components/ErrorBoundary';
import OnboardingModal from './components/OnboardingModal';
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal';

function AppContent() {
  const navigate = useNavigate();
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);

  // Keyboard Shortcuts Listener
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const isShortcutModifier = e.ctrlKey || e.metaKey;

      if (isShortcutModifier && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        navigate('/search');
      } else if (isShortcutModifier && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (window.api && window.api.toggleOverlay) {
          window.api.toggleOverlay();
        }
      } else if (isShortcutModifier && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        navigate('/reports');
      } else if (isShortcutModifier && e.key === ',') {
        e.preventDefault();
        navigate('/settings');
      } else if (e.key === '?' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setShowShortcutsModal(true);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [navigate]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#1a1a1a] text-[#e5e7eb] overflow-hidden select-none font-sans">
      {/* Custom Frameless Titlebar */}
      <Titlebar />

      {/* Main Application Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Fixed Left Sidebar */}
        <Sidebar onOpenShortcuts={() => setShowShortcutsModal(true)} />

        {/* Main Content Area */}
        <main className="flex-1 bg-[#1a1a1a] flex flex-col overflow-hidden relative">
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/timeline" element={<Timeline />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/search" element={<Search />} />
              <Route path="/reports" element={<ReportEditor />} />
              <Route path="/templates" element={<Templates />} />
              <Route path="/templates/designer" element={<TemplateDesigner />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </ErrorBoundary>
        </main>
      </div>

      {/* First Launch Onboarding Modal */}
      <OnboardingModal />

      {/* Keyboard Shortcuts Cheatsheet Modal */}
      <KeyboardShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <Router>
          <AppContent />
        </Router>
      </ToastProvider>
    </ErrorBoundary>
  );
}
