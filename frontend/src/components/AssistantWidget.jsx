import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, Lock, RotateCcw, X } from 'lucide-react';
import assistantAvatar from '../assets/assistant-avatar.png';
import { askAssistant } from '../api/client';
import { useApp } from '../context/AppContext';

const STORAGE_KEY = 'autopr_assistant_history_v2';
const LEGACY_STORAGE_KEY = 'autopr_assistant_history';
const MAX_STORED_MESSAGES = 30;
const MAX_HISTORY_SENT = 6;

const STARTER_PROMPTS = [
  'What is AutoPR and how does it work?',
  'How do I connect my GitHub account?',
  'What pricing plans does AutoPR offer?',
];

function loadStoredMessages() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m) =>
          m &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string'
      )
      .slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function renderInline(text) {
  const parts = String(text || '').split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-[6px] bg-[#F3F3FE] text-[#191B23] font-mono text-[11px] font-semibold"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#191B23]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isTableSeparator(line) {
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(line.trim());
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function MarkdownMessage({ content }) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', text: headingMatch[1] });
      i += 1;
      continue;
    }

    blocks.push({ type: 'p', text: trimmed });
    i += 1;
  }

  return (
    <div className="space-y-2">
      {blocks.map((block, bIdx) => {
        if (block.type === 'table') {
          return (
            <div
              key={bIdx}
              className="overflow-x-auto rounded-[12px] border border-[#E1E2ED] bg-white"
            >
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#EEF0FF] text-[#002A78] border-b border-[#E1E2ED]">
                    {block.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-2.5 py-1.5 font-semibold whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E2ED] bg-white">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-2.5 py-1.5 text-[#434655] align-top"
                        >
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === 'ul') {
          return (
            <ul key={bIdx} className="list-disc pl-4 space-y-1">
              {block.items.map((item, idx) => (
                <li key={idx}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === 'ol') {
          return (
            <ol key={bIdx} className="list-decimal pl-4 space-y-1">
              {block.items.map((item, idx) => (
                <li key={idx}>{renderInline(item)}</li>
              ))}
            </ol>
          );
        }
        if (block.type === 'heading') {
          return (
            <div key={bIdx} className="font-semibold text-[#191B23]">
              {renderInline(block.text)}
            </div>
          );
        }
        return <p key={bIdx}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
}

export default function AssistantWidget() {
  const { isAuthenticated, loginWithGitHub } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(loadStoredMessages);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const panelRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (!isOpen || !panel) return undefined;

    const canScrollInDirection = (el, deltaX, deltaY) => {
      const axis = Math.abs(deltaX) > Math.abs(deltaY) ? 'x' : 'y';
      const delta = axis === 'x' ? deltaX : deltaY;
      if (delta === 0) return false;

      let node = el instanceof Element ? el : el?.parentElement;
      while (node && node !== panel.parentElement) {
        const style = window.getComputedStyle(node);
        const overflow = axis === 'x' ? style.overflowX : style.overflowY;
        const pos = axis === 'x' ? node.scrollLeft : node.scrollTop;
        const clientSize = axis === 'x' ? node.clientWidth : node.clientHeight;
        const scrollSize = axis === 'x' ? node.scrollWidth : node.scrollHeight;

        if (
          (overflow === 'auto' || overflow === 'scroll') &&
          scrollSize > clientSize + 1 &&
          (delta < 0 ? pos > 0.5 : pos + clientSize < scrollSize - 0.5)
        ) {
          return true;
        }
        if (node === panel) break;
        node = node.parentElement;
      }
      return false;
    };

    const handleWheel = (e) => {
      e.stopPropagation();
      if (e.deltaX === 0 && e.deltaY === 0) return;
      if (!canScrollInDirection(e.target, e.deltaX, e.deltaY)) {
        e.preventDefault();
      }
    };

    panel.addEventListener('wheel', handleWheel, { passive: false });
    return () => panel.removeEventListener('wheel', handleWheel);
  }, [isOpen]);

  useEffect(() => {
    if (!isAuthenticated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, isAuthenticated]);

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isOpen, isAuthenticated, messages, loading]);

  const handleClearHistory = () => {
    setMessages([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSend = async (rawText) => {
    const question = rawText.trim();
    if (!question || loading || !isAuthenticated) return;

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-MAX_HISTORY_SENT)
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [...prev, { role: 'user', content: question }]);
    setInput('');
    setLoading(true);

    try {
      const data = await askAssistant(question, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data?.answer || 'No response received.',
          inScope: data?.in_scope !== false,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            err?.message ||
            'AutoPR assistant could not answer right now. Please try again.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSend(input);
  };

  return (
    <div
      style={{ fontFamily: '"Inter", system-ui, -apple-system, sans-serif' }}
      className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3"
    >
      {isOpen && (
        <section
          ref={panelRef}
          data-lenis-prevent
          aria-label="AutoPR Assistant"
          className="forge-price-pop w-[calc(100vw-2rem)] sm:w-[440px] max-h-[calc(100vh-8.5rem)] rounded-[20px] bg-white border border-[#E1E2ED] shadow-[0_20px_48px_-12px_rgba(25,27,35,0.14)] overflow-hidden overscroll-contain flex flex-col"
        >
          {/* Header */}
          <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E1E2ED] bg-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0 w-10 h-10 rounded-[14px] bg-[#EEF0FF] p-0.5 flex items-center justify-center">
                <img
                  src={assistantAvatar}
                  alt="AutoPR Assistant"
                  className="w-full h-full rounded-[12px] object-contain"
                />
                <span
                  role="status"
                  aria-label="Assistant online"
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#16A34A] ring-2 ring-white"
                />
              </div>

              <div className="min-w-0">
                <h2 className="font-sans text-[16px] leading-[22px] tracking-[-0.1px] font-semibold text-[#191B23] truncate">
                  AutoPR Assistant
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isAuthenticated && messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  title="Clear chat history"
                  aria-label="Clear chat history"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#434655] hover:bg-[#F3F3FE] hover:text-[#191B23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] transition-colors duration-150 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#434655] hover:bg-[#F3F3FE] hover:text-[#191B23] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] transition-colors duration-150 cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
          </header>

          {/* Conversation & Quick Questions Body */}
          <div
            data-lenis-prevent
            className="px-5 py-5 flex-1 flex flex-col gap-4 max-h-[460px] overflow-y-auto overscroll-contain bg-white"
          >
            {!isAuthenticated ? (
              <div className="py-6 px-4 rounded-[16px] bg-[#F8F9FD] border border-[#E1E2ED] flex flex-col items-center text-center gap-3">
                <div className="w-11 h-11 rounded-[14px] bg-[#EEF0FF] text-[#004AC6] flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-[15px] font-semibold text-[#191B23]">
                    Log in required to chat
                  </h3>
                  <p className="text-[13px] leading-[19px] text-[#434655]">
                    Please sign in with your GitHub account to ask questions
                    using the AutoPR Assistant.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loginWithGitHub}
                  className="inline-flex h-10 items-center px-5 rounded-full bg-[#004AC6] hover:bg-[#2563EB] text-white text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Log in with GitHub
                </button>
              </div>
            ) : (
              <>
                {/* Quick Questions */}
                {messages.length === 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-[11px] leading-[14px] tracking-[0.6px] font-semibold uppercase text-[#737686]">
                  QUICK QUESTIONS
                </span>
                <div className="flex flex-col gap-2">
                  {STARTER_PROMPTS.map((promptText) => (
                    <button
                      key={promptText}
                      type="button"
                      onClick={() => handleSend(promptText)}
                      className="group w-full flex items-center justify-between gap-3 text-left px-4 py-3 rounded-[12px] bg-[#F8F9FD] border border-[#E1E2ED] hover:bg-[#EEF0FF] hover:border-[#004AC6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] transition-colors duration-150 cursor-pointer"
                    >
                      <span className="text-[14px] leading-[21px] text-[#191B23] group-hover:text-[#002A78]">
                        {promptText}
                      </span>
                      <ArrowRight
                        className="w-[18px] h-[18px] text-[#737686] group-hover:text-[#004AC6] shrink-0 transition-colors"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Messages Thread */}
            {messages.length > 0 && (
              <div className="flex flex-col gap-3">
                {messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  if (isUser) {
                    return (
                      <div
                        key={idx}
                        className="self-end max-w-[85%] px-4 py-2 rounded-[16px] bg-[#004AC6] text-white text-[14px] leading-[21px] whitespace-pre-wrap"
                      >
                        {msg.content}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={idx}
                      className="self-start flex items-start gap-2.5 max-w-[95%]"
                    >
                      <img
                        src={assistantAvatar}
                        alt="Assistant"
                        className="w-7 h-7 rounded-[10px] bg-[#EEF0FF] p-0.5 object-contain shrink-0 mt-0.5 border border-[#E1E2ED]"
                      />
                      <div
                        className={`min-w-0 px-4 py-3 rounded-[16px] text-[14px] leading-[21px] ${
                          msg.isError
                            ? 'bg-[#FFDAD6] border border-[#BA1A1A]/20 text-[#93000A]'
                            : 'bg-[#F8F9FD] border border-[#E1E2ED] text-[#191B23]'
                        }`}
                      >
                        <MarkdownMessage content={msg.content} />
                      </div>
                    </div>
                  );
                })}

                {loading && (
                  <div className="self-start flex items-start gap-2.5">
                    <img
                      src={assistantAvatar}
                      alt="Assistant typing"
                      className="w-7 h-7 rounded-[10px] bg-[#EEF0FF] p-0.5 object-contain shrink-0 mt-0.5 border border-[#E1E2ED]"
                    />
                    <div className="px-4 py-3 rounded-[16px] bg-[#F8F9FD] border border-[#E1E2ED] inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#004AC6] animate-bounce" />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#004AC6] animate-bounce"
                        style={{ animationDelay: '120ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#004AC6] animate-bounce"
                        style={{ animationDelay: '240ms' }}
                      />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
              </>
            )}
          </div>

          {/* Composer Footer (Authenticated Users Only) */}
          {isAuthenticated && (
            <footer className="px-5 py-4 border-t border-[#E1E2ED] bg-white shrink-0">
              <form onSubmit={handleSubmit} className="w-full">
                <div className="w-full flex items-center gap-2 p-1 pl-4 rounded-[16px] bg-[#F8F9FD] border border-[#E1E2ED] focus-within:border-[#004AC6] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#EEF0FF] transition-colors duration-150">
                  <label htmlFor="chat-input" className="sr-only">
                    Ask about AutoPR
                  </label>
                  <input
                    ref={inputRef}
                    id="chat-input"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask about AutoPR..."
                    autoComplete="off"
                    maxLength={500}
                    disabled={loading}
                    style={{ outline: 'none', boxShadow: 'none' }}
                    className="w-full bg-transparent border-0 p-0 text-[14px] leading-[21px] text-[#191B23] placeholder:text-[#737686] focus:outline-none focus:ring-0"
                  />
                  <button
                    type="submit"
                    disabled={loading || !input.trim()}
                    aria-label="Send question"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-[12px] bg-[#004AC6] text-white hover:bg-[#2563EB] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] shrink-0 transition-colors duration-150 cursor-pointer"
                  >
                    <ArrowUp className="w-[18px] h-[18px]" />
                  </button>
                </div>
              </form>
            </footer>
          )}
        </section>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 pl-3 pr-4 py-2 rounded-full bg-white border border-[#E1E2ED] text-[#191B23] shadow-[0_12px_32px_-8px_rgba(25,27,35,0.14)] hover:bg-[#F8F9FD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004AC6] transition-colors duration-150 cursor-pointer"
      >
        <span className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#EEF0FF] p-0.5 shrink-0">
          <img
            src={assistantAvatar}
            alt="AutoPR Assistant"
            className="w-full h-full rounded-full object-contain"
          />
        </span>
        <span className="text-[14px] leading-[20px] font-medium text-[#191B23]">
          {isOpen ? 'Close Chat' : 'Ask AutoPR'}
        </span>
      </button>
    </div>
  );
}
