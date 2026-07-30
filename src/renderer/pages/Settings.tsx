import React, { useState, useEffect } from 'react';
import { SettingsIcon, SparklesIcon, ExternalLinkIcon } from '../components/Icons';
import { useToast } from '../components/ToastContext';

export default function Settings() {
  const { showToast } = useToast();

  const [provider, setProvider] = useState<'openai' | 'ollama'>('openai');
  const [openAiApiKey, setOpenAiApiKey] = useState<string>('');
  const [openAiModel, setOpenAiModel] = useState<string>('gpt-4o-mini');
  const [ollamaModel, setOllamaModel] = useState<string>('llama3');
  const [defaultPrompt, setDefaultPrompt] = useState<string>(
    'Generate a professional monthly report. Highlight achievements. Use formal language. Avoid repetition. Maximum 3 pages.'
  );

  // Git & Redmine Settings
  const [gitRepoPath, setGitRepoPath] = useState<string>('');
  const [gitEnabled, setGitEnabled] = useState<boolean>(false);
  const [redmineUrl, setRedmineUrl] = useState<string>('');
  const [redmineApiKey, setRedmineApiKey] = useState<string>('');
  const [redmineEnabled, setRedmineEnabled] = useState<boolean>(false);

  // Status & Feedback
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  // Load saved settings
  useEffect(() => {
    async function loadAllSettings() {
      if (window.api && window.api.getSetting) {
        const prov = await window.api.getSetting('ai_provider');
        if (prov === 'ollama') setProvider('ollama');

        const key = await window.api.getSetting('openai_api_key');
        if (key) setOpenAiApiKey(key);

        const oModel = await window.api.getSetting('openai_model');
        if (oModel) setOpenAiModel(oModel);

        const olModel = await window.api.getSetting('ollama_model');
        if (olModel) setOllamaModel(olModel);

        const prompt = await window.api.getSetting('default_ai_prompt');
        if (prompt) setDefaultPrompt(prompt);

        const repo = await window.api.getSetting('git_repo_path');
        if (repo) setGitRepoPath(repo);

        const gitOn = await window.api.getSetting('git_enabled');
        if (gitOn) setGitEnabled(gitOn === 'true');

        const rmUrl = await window.api.getSetting('redmine_url');
        if (rmUrl) setRedmineUrl(rmUrl);

        const rmKey = await window.api.getSetting('redmine_api_key');
        if (rmKey) setRedmineApiKey(rmKey);

        const rmOn = await window.api.getSetting('redmine_enabled');
        if (rmOn) setRedmineEnabled(rmOn === 'true');
      }
    }
    loadAllSettings();
  }, []);

  const handleSaveSettings = async () => {
    if (window.api && window.api.setSetting) {
      await window.api.setSetting('ai_provider', provider);
      await window.api.setSetting('openai_api_key', openAiApiKey);
      await window.api.setSetting('openai_model', openAiModel);
      await window.api.setSetting('ollama_model', ollamaModel);
      await window.api.setSetting('default_ai_prompt', defaultPrompt);
      await window.api.setSetting('git_repo_path', gitRepoPath);
      await window.api.setSetting('git_enabled', gitEnabled ? 'true' : 'false');
      await window.api.setSetting('redmine_url', redmineUrl);
      await window.api.setSetting('redmine_api_key', redmineApiKey);
      await window.api.setSetting('redmine_enabled', redmineEnabled ? 'true' : 'false');

      showToast('Settings saved successfully!', 'success');
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    await handleSaveSettings();

    try {
      if (window.api && window.api.testAIConnection) {
        const result = await window.api.testAIConnection();
        setTestResult(result);
        if (result.success) {
          showToast(result.message, 'success');
        } else {
          showToast(result.message, 'error');
        }
      }
    } catch (err: any) {
      const msg = err?.message || 'Connection test failed.';
      setTestResult({ success: false, message: msg });
      showToast(msg, 'error');
    } finally {
      setIsTesting(false);
    }
  };

  const handleOpenDataFolder = async () => {
    if (window.api && window.api.openDataFolder) {
      await window.api.openDataFolder();
    }
  };

  const handleBackupData = async () => {
    if (window.api && window.api.backupData) {
      const ok = await window.api.backupData();
      if (ok) {
        showToast('Database archive backup created successfully!', 'success');
      }
    }
  };

  const handleRestoreData = async () => {
    if (window.api && window.api.restoreData) {
      const ok = await window.api.restoreData();
      if (ok) {
        showToast('Data archive restored successfully! Reloading...', 'success');
        setTimeout(() => window.location.reload(), 1500);
      }
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#242424] p-5 rounded-2xl border border-[#333333]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
            <SettingsIcon size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#f8fafc]">Application Settings</h1>
            <p className="text-xs text-[#94a3b8]">Configure AI Providers, Git/Redmine integrations, and backup options</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSaveSettings}
            className="px-5 py-2.5 bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] font-bold rounded-xl text-xs transition-all shadow-md active:scale-95"
          >
            Save All Settings
          </button>
        </div>
      </div>

      {/* 1. AI Provider Engine Configuration */}
      <div className="bg-[#242424] border border-[#333333] rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#333333] pb-3">
          <h2 className="text-sm font-bold text-[#f8fafc] flex items-center gap-2">
            <SparklesIcon size={18} className="text-[#6ee7b7]" />
            <span>AI Processing Engine Provider</span>
          </h2>

          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-lg transition-colors disabled:opacity-50"
          >
            {isTesting ? (
              <>
                <div className="w-3 h-3 border-2 border-[#6ee7b7] border-t-transparent rounded-full animate-spin" />
                <span>Testing...</span>
              </>
            ) : (
              <span>⚡ Test Connection</span>
            )}
          </button>
        </div>

        {/* Test Result Feedback Toast */}
        {testResult && (
          <div
            className={`p-3 rounded-xl text-xs font-mono border ${
              testResult.success
                ? 'bg-[#064e3b]/30 text-[#6ee7b7] border-[#6ee7b7]/40'
                : 'bg-[#991b1b]/30 text-[#f87171] border-[#f87171]/40'
            }`}
          >
            {testResult.success ? '✓ ' : '✕ '} {testResult.message}
          </div>
        )}

        {/* Radio Selection for AI Provider */}
        <div className="grid grid-cols-2 gap-4">
          <label
            onClick={() => setProvider('openai')}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              provider === 'openai'
                ? 'bg-[#6ee7b7]/10 border-[#6ee7b7]'
                : 'bg-[#1a1a1a] border-[#333333] opacity-70 hover:opacity-100'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-xs text-[#f8fafc]">OpenAI API (Cloud)</span>
              <input
                type="radio"
                name="provider"
                checked={provider === 'openai'}
                onChange={() => setProvider('openai')}
                className="accent-[#6ee7b7]"
              />
            </div>
            <p className="text-[11px] text-[#94a3b8]">gpt-4o-mini fast cloud synthesis. Requires OpenAI API key.</p>
          </label>

          <label
            onClick={() => setProvider('ollama')}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              provider === 'ollama'
                ? 'bg-[#6ee7b7]/10 border-[#6ee7b7]'
                : 'bg-[#1a1a1a] border-[#333333] opacity-70 hover:opacity-100'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-xs text-[#f8fafc]">Ollama (Local AI)</span>
              <input
                type="radio"
                name="provider"
                checked={provider === 'ollama'}
                onChange={() => setProvider('ollama')}
                className="accent-[#6ee7b7]"
              />
            </div>
            <p className="text-[11px] text-[#94a3b8]">Runs 100% offline on localhost:11434. No API key needed.</p>
          </label>
        </div>

        {/* Provider Specific Inputs */}
        {provider === 'openai' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1">OpenAI API Key</label>
              <input
                type="password"
                placeholder="sk-proj-..."
                value={openAiApiKey}
                onChange={(e) => setOpenAiApiKey(e.target.value)}
                className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1">OpenAI Model Name</label>
              <input
                type="text"
                placeholder="gpt-4o-mini"
                value={openAiModel}
                onChange={(e) => setOpenAiModel(e.target.value)}
                className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
              />
            </div>
          </div>
        ) : (
          <div className="pt-2">
            <label className="block text-xs font-medium text-[#94a3b8] mb-1">Ollama Model Name</label>
            <input
              type="text"
              placeholder="llama3"
              value={ollamaModel}
              onChange={(e) => setOllamaModel(e.target.value)}
              className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
            />
            <span className="text-[10px] text-[#64748b] mt-1 block">Ensure local server is running at http://localhost:11434</span>
          </div>
        )}

        {/* Default AI Prompt */}
        <div>
          <label className="block text-xs font-medium text-[#94a3b8] mb-1">Default AI Generation System Prompt</label>
          <textarea
            rows={2}
            value={defaultPrompt}
            onChange={(e) => setDefaultPrompt(e.target.value)}
            className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7] resize-none"
          />
        </div>
      </div>

      {/* 2. Git Integration Settings */}
      <div className="bg-[#242424] border border-[#333333] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#333333] pb-3">
          <h2 className="text-sm font-bold text-[#f8fafc] flex items-center gap-2">
            <span>Git Repository Integration</span>
          </h2>
          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
            <input
              type="checkbox"
              checked={gitEnabled}
              onChange={(e) => setGitEnabled(e.target.checked)}
              className="accent-[#6ee7b7]"
            />
            <span className={gitEnabled ? 'text-[#6ee7b7]' : 'text-[#94a3b8]'}>
              {gitEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </label>
        </div>

        {gitEnabled && (
          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-1">Git Repository Root Path</label>
            <input
              type="text"
              placeholder="e.g. C:\Users\dev\projects\my-app"
              value={gitRepoPath}
              onChange={(e) => setGitRepoPath(e.target.value)}
              className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
            />
          </div>
        )}
      </div>

      {/* 3. Redmine Integration Settings */}
      <div className="bg-[#242424] border border-[#333333] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#333333] pb-3">
          <h2 className="text-sm font-bold text-[#f8fafc] flex items-center gap-2">
            <span>Redmine Ticket Integration</span>
          </h2>
          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
            <input
              type="checkbox"
              checked={redmineEnabled}
              onChange={(e) => setRedmineEnabled(e.target.checked)}
              className="accent-[#6ee7b7]"
            />
            <span className={redmineEnabled ? 'text-[#6ee7b7]' : 'text-[#94a3b8]'}>
              {redmineEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </label>
        </div>

        {redmineEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1">Redmine Base URL</label>
              <input
                type="text"
                placeholder="https://redmine.company.com"
                value={redmineUrl}
                onChange={(e) => setRedmineUrl(e.target.value)}
                className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1">Redmine API Key</label>
              <input
                type="password"
                placeholder="API Key"
                value={redmineApiKey}
                onChange={(e) => setRedmineApiKey(e.target.value)}
                className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. Data Management & Backup */}
      <div className="bg-[#242424] border border-[#333333] rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#f8fafc] border-b border-[#333333] pb-3">
          Data Backup & Restore
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleOpenDataFolder}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#f8fafc] border border-[#333333] rounded-xl text-xs font-semibold transition-colors"
          >
            <ExternalLinkIcon size={14} />
            <span>Open Data Directory</span>
          </button>

          <button
            type="button"
            onClick={handleBackupData}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#6ee7b7] border border-[#6ee7b7]/30 rounded-xl text-xs font-semibold transition-colors font-mono"
          >
            <span>💾 Backup Data Archive</span>
          </button>

          <button
            type="button"
            onClick={handleRestoreData}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-[#60a5fa] border border-[#60a5fa]/30 rounded-xl text-xs font-semibold transition-colors font-mono"
          >
            <span>🔄 Restore Data Archive</span>
          </button>
        </div>
      </div>
    </div>
  );
}
