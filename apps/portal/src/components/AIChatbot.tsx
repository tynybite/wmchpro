'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageCircle,
  X,
  Send,
  Bot,
  User,
  Loader2,
  Sparkles,
  ChevronDown,
} from 'lucide-react';
import { clientApi } from '@/lib/api-client';
import Image from 'next/image';
import Lottie from 'lottie-react';
import botData from '../../public/bot.json';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';
function resolveAvatarUrl(url: string) {
  if (url.startsWith('/api/') || url.startsWith('http')) return url;
  return `${API_URL}${url}`;
}


interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

export function AIChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [userInitials, setUserInitials] = useState<string>('');
  const [isChatbotEnabled, setIsChatbotEnabled] = useState(false); // hide-first; show only after settings confirm

  useEffect(() => {
    const checkChatbotSetting = () => {
      fetch('/api/v1/public/settings')
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            const raw = data.data.enable_chatbot;
            // Only show if explicitly set to true / 'true' / 1 / '1'
            const enabled = raw === true || raw === 'true' || raw === 1 || raw === '1';
            setIsChatbotEnabled(enabled);
          }
          // If fetch fails or key missing → stay false (hidden)
        })
        .catch(() => { /* keep current state (false) */ });
    };

    checkChatbotSetting();

    // Re-check when user returns to tab (e.g. after saving in admin settings)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkChatbotSetting();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Poll every 60s to catch admin changes
    const interval = setInterval(checkChatbotSetting, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearInterval(interval);
    };
  }, []);


  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.profile) {
          setUserAvatar(data.data.profile.avatarUrl);
          const initials = (data.data.profile.fullName || 'User')
            .split(' ')
            .map((n: string) => n[0])
            .join('')
            .substring(0, 2)
            .toUpperCase();
          setUserInitials(initials);
        } else {
          const token = document.cookie.match(/access_token=([^;]+)/)?.[1];
          if (token) {
            try {
              const payload = JSON.parse(atob(token.split('.')[1]));
              if (payload.fullName) {
                setUserInitials(payload.fullName.charAt(0).toUpperCase());
              }
            } catch { /* ignore */ }
          }
        }
      })
      .catch(() => { /* ignore */ });
  }, []);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'assistant',
          text: "Hi! 👋 I'm your **WMCH Portal Assistant**. I can help you navigate the portal, understand features, or answer questions. What can I help you with?",
          timestamp: new Date(),
        },
      ]);
    }
  }, [isOpen, messages.length]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const threshold = 100;
    const distFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    setShowScrollDown(distFromBottom > threshold);
  }, []);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    // Resize textarea back to default
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }

    try {
      const history = messages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await clientApi.post<{ reply: string }>('/chat', {
        message: trimmed,
        history,
      });

      if (res.success && res.data) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            text: res.data!.reply,
            timestamp: new Date(),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: "Sorry, I couldn't process that. Please try again.",
            timestamp: new Date(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Something went wrong. Please check your connection and try again.',
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // Auto-grow
    const ta = e.target;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
  };

  if (!isChatbotEnabled) {
    return null;
  }

  return (
    <>
      {/* Floating Action Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsOpen(true)}
            className="ai-chat-fab"
            aria-label="Open AI Assistant"
            style={{ 
              background: 'transparent', 
              boxShadow: 'none', 
              border: 'none', 
              padding: 0, 
              width: 100, 
              height: 100, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center' 
            }}
          >
            <div style={{ width: 150, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lottie animationData={botData} loop={true} style={{ width: '100%', height: '100%', transform: 'scale(1.5)' }} />
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="ai-chat-window"
          >
            {/* Header */}
            <div className="ai-chat-header">
              <div className="ai-chat-header-left">
                <div className="ai-chat-avatar" style={{ background: 'transparent', padding: 0, boxShadow: 'none' }}>
                  <Lottie animationData={botData} loop={true} style={{ width: 52, height: 52, transform: 'scale(1.5)' }} />
                </div>
                <div>
                  <h3 className="ai-chat-title">WMCH Assistant</h3>
                  <span className="ai-chat-status">
                    <span className="ai-chat-status-dot" />
                    Online
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="ai-chat-close"
                aria-label="Close chat"
              >
                <X size={18} />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="ai-chat-messages custom-scrollbar"
            >
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`ai-chat-bubble-row ${msg.role === 'user' ? 'ai-chat-bubble-row--user' : ''}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="ai-chat-bubble-avatar flex items-center justify-center p-0 bg-transparent shadow-none" style={{ background: 'transparent' }}>
                      <Lottie animationData={botData} loop={true} style={{ width: 46, height: 46, transform: 'scale(1.6)' }} />
                    </div>
                  )}
                  <div
                    className={`ai-chat-bubble ${msg.role === 'user' ? 'ai-chat-bubble--user' : 'ai-chat-bubble--ai'}`}
                  >
                    <div
                      className="ai-chat-bubble-text"
                      dangerouslySetInnerHTML={{
                        __html: formatMarkdown(msg.text),
                      }}
                    />
                  </div>
                  {msg.role === 'user' && (
                    <div className="ai-chat-bubble-avatar ai-chat-bubble-avatar--user overflow-hidden flex items-center justify-center">
                      {userAvatar ? (
                        <Image src={resolveAvatarUrl(userAvatar)} alt="User" width={28} height={28} className="w-full h-full object-cover" unoptimized />
                      ) : userInitials ? (
                        <span className="text-[10px] font-bold text-white">{userInitials}</span>
                      ) : (
                        <User size={14} />
                      )}
                    </div>
                  )}
                </motion.div>
              ))}

              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="ai-chat-bubble-row"
                >
                  <div className="ai-chat-bubble-avatar">
                    <Bot size={14} />
                  </div>
                  <div className="ai-chat-bubble ai-chat-bubble--ai">
                    <div className="ai-chat-typing">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Scroll-to-bottom button */}
            <AnimatePresence>
              {showScrollDown && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={() => scrollToBottom()}
                  className="ai-chat-scroll-btn"
                >
                  <ChevronDown size={16} />
                </motion.button>
              )}
            </AnimatePresence>

            {/* Input */}
            <div className="ai-chat-input-area">
              <textarea
                ref={inputRef}
                value={input}
                onChange={handleTextareaInput}
                onKeyDown={handleKeyDown}
                placeholder="Ask me anything..."
                rows={1}
                className="ai-chat-input"
                disabled={isLoading}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className="ai-chat-send"
                aria-label="Send message"
              >
                {isLoading ? (
                  <Loader2 size={18} className="ai-chat-spin" />
                ) : (
                  <Send size={18} />
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Minimal markdown → HTML (bold, italic, lists, code) */
function formatMarkdown(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n/g, '<br/>');
}
