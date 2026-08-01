import React, { useState, useEffect } from 'react';
import { SparklesIcon } from './Icons';

export default function OnboardingModal() {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [step, setStep] = useState<number>(1);
  const shortcutLabel = navigator.platform.toLowerCase().includes('mac')
    ? 'Cmd + Shift + Space'
    : 'Ctrl + Shift + Space';

  // Form states for setup
  const [projectName, setProjectName] = useState<string>('My Project');
  const [projectColor, setProjectColor] = useState<string>('#6ee7b7');
  const [aiProvider, setAiProvider] = useState<'openai' | 'ollama'>('openai');
  const [openAiKey, setOpenAiKey] = useState<string>('');

  useEffect(() => {
    async function checkOnboarding() {
      if (window.api && window.api.getSetting) {
        const onboarded = await window.api.getSetting('onboarded');
        if (onboarded !== 'true') {
          setIsOpen(true);
        }
      }
    }
    checkOnboarding();
  }, []);

  const handleFinish = async () => {
    if (window.api && window.api.setSetting) {
      // Save initial project if provided
      if (projectName.trim() && window.api.createProject) {
        await window.api.createProject({ name: projectName, color: projectColor });
      }

      // Save AI provider
      await window.api.setSetting('ai_provider', aiProvider);
      if (openAiKey) {
        await window.api.setSetting('openai_api_key', openAiKey);
      }

      // Mark onboarded
      await window.api.setSetting('onboarded', 'true');
    }
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="WorkLogger AI Onboarding Setup" className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-[#242424] border border-[#333333] rounded-3xl p-7 max-w-lg w-full space-y-6 shadow-2xl relative">
        {/* Step Indicator Badges */}
        <div className="flex items-center justify-between border-b border-[#333333] pb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#6ee7b7]/15 text-[#6ee7b7] flex items-center justify-center font-bold font-mono text-xs">
              WLAI
            </div>
            <span className="font-bold text-sm text-[#f8fafc]">WorkLogger AI Setup</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono">
            {[1, 2, 3, 4].map((s) => (
              <span
                key={s}
                className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${
                  s === step
                    ? 'bg-[#6ee7b7] text-[#064e3b]'
                    : s < step
                    ? 'bg-[#1a1a1a] text-[#6ee7b7] border border-[#6ee7b7]/40'
                    : 'bg-[#1a1a1a] text-[#64748b]'
                }`}
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        {/* Step Content Panels */}
        {step === 1 && (
          <div className="space-y-4 text-center py-4">
            <div className="w-14 h-14 bg-[#6ee7b7]/10 text-[#6ee7b7] rounded-2xl flex items-center justify-center mx-auto text-2xl">
              🚀
            </div>
            <h2 className="text-xl font-extrabold text-[#f8fafc]">Welcome to WorkLogger</h2>
            <p className="text-xs text-[#94a3b8] leading-relaxed max-w-sm mx-auto">
              Your developer work log assistant. Track commits, merge requests, tickets, and screenshots — then generate AI-powered monthly reports in seconds.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#f8fafc]">Create Your First Project</h2>
            <p className="text-xs text-[#94a3b8]">Organize your daily work logs under projects</p>

            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1">Project Name</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94a3b8] mb-1">Project Badge Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={projectColor}
                  onChange={(e) => setProjectColor(e.target.value)}
                  className="w-10 h-10 rounded-xl bg-transparent border-0 cursor-pointer"
                />
                <span className="text-xs font-mono text-[#6ee7b7]">{projectColor}</span>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#f8fafc]">Configure AI Report Engine</h2>
            <p className="text-xs text-[#94a3b8]">Choose your preferred AI Provider</p>

            <div className="grid grid-cols-2 gap-3">
              <label
                onClick={() => setAiProvider('openai')}
                className={`p-3 rounded-xl border cursor-pointer ${
                  aiProvider === 'openai' ? 'bg-[#6ee7b7]/10 border-[#6ee7b7]' : 'bg-[#1a1a1a] border-[#333333]'
                }`}
              >
                <span className="block font-bold text-xs text-[#f8fafc]">OpenAI API</span>
                <span className="text-[10px] text-[#94a3b8]">Cloud gpt-4o-mini</span>
              </label>

              <label
                onClick={() => setAiProvider('ollama')}
                className={`p-3 rounded-xl border cursor-pointer ${
                  aiProvider === 'ollama' ? 'bg-[#6ee7b7]/10 border-[#6ee7b7]' : 'bg-[#1a1a1a] border-[#333333]'
                }`}
              >
                <span className="block font-bold text-xs text-[#f8fafc]">Ollama Local</span>
                <span className="text-[10px] text-[#94a3b8]">100% Offline llama3</span>
              </label>
            </div>

            {aiProvider === 'openai' && (
              <div>
                <label className="block text-xs font-medium text-[#94a3b8] mb-1">OpenAI API Key (Optional)</label>
                <input
                  type="password"
                  placeholder="sk-proj-..."
                  value={openAiKey}
                  onChange={(e) => setOpenAiKey(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs font-mono text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
                />
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 text-center py-2">
            <div className="w-12 h-12 bg-[#6ee7b7]/10 text-[#6ee7b7] rounded-2xl flex items-center justify-center mx-auto text-xl">
              ⌨️
            </div>
            <h2 className="text-lg font-bold text-[#f8fafc]">Quick Capture Shortcut</h2>
            <p className="text-xs text-[#94a3b8] leading-relaxed">
              Press <kbd className="px-2 py-1 bg-[#1a1a1a] border border-[#3d3d3d] rounded-lg text-[#6ee7b7] font-mono">{shortcutLabel}</kbd> anywhere on your computer to open the instant WorkLogger capture window.
            </p>
          </div>
        )}

        {/* Wizard Footer Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-[#333333]">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="px-4 py-2 text-xs font-semibold text-[#94a3b8] hover:text-[#f8fafc]"
            >
              Back
            </button>
          ) : <div />}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="px-5 py-2.5 bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] font-bold rounded-xl text-xs transition-all active:scale-95"
            >
              Next Step →
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="px-6 py-2.5 bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] font-extrabold rounded-xl text-xs transition-all shadow-md active:scale-95"
            >
              Start Using WorkLogger ✨
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
