import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import useVaultStore from '../../store/vaultStore';
import useDocumentVault from '../../hooks/useDocumentVault';

const SUGGESTIONS = [
  'What is the main topic of this document?',
  'Summarize the key points',
  'What are the most important terms defined here?',
  'Are there any dates, numbers, or figures I should know about?',
];

const DocumentChat = () => {
  const selectedDocumentId = useVaultStore((s) => s.selectedDocumentId);
  const chatHistory = useVaultStore((s) => s.chatHistory);
  const isChatLoading = useVaultStore((s) => s.isChatLoading);
  const consumePrefilled = useVaultStore((s) => s.consumePrefilledQuestion);
  const prefilled = useVaultStore((s) => s.prefilledChatQuestion);

  const { askQuestion, loadChatHistory, clearChatHistory } = useDocumentVault();
  const [draft, setDraft] = useState('');
  const messagesRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (selectedDocumentId) loadChatHistory(selectedDocumentId);
  }, [selectedDocumentId, loadChatHistory]);

  useEffect(() => {
    if (prefilled && selectedDocumentId) {
      const q = consumePrefilled();
      if (q) {
        askQuestion(selectedDocumentId, q);
      }
    }
  }, [prefilled, selectedDocumentId, consumePrefilled, askQuestion]);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [chatHistory]);

  const submit = (override) => {
    const q = (override ?? draft).trim();
    if (!q || !selectedDocumentId || isChatLoading) return;
    askQuestion(selectedDocumentId, q);
    setDraft('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  if (!selectedDocumentId) {
    return (
      <GlassCard className="vd-pane">
        <div className="vd-label">CHAT</div>
        <p className="vd-empty-line">Select a document to start chatting.</p>
      </GlassCard>
    );
  }

  return (
    <GlassCard className="vd-pane">
      <div className="vd-pane-head">
        <div>
          <div className="vd-label">ASK ABOUT THIS DOCUMENT</div>
          <div style={{ fontSize: 12, color: 'var(--vd-text-muted)', marginTop: 4 }}>
            Streaming answers powered by local LLM · grounded only in this document
          </div>
        </div>
        {chatHistory.length > 0 && (
          <button
            type="button"
            className="vd-link-button"
            onClick={() => {
              if (window.confirm('Clear this conversation?')) {
                clearChatHistory(selectedDocumentId);
              }
            }}
          >
            Clear
          </button>
        )}
      </div>

      <div className="vd-pane-body" ref={messagesRef}>
        {chatHistory.length === 0 ? (
          <div className="vd-suggest-wrap">
            <div className="vd-label">TRY ASKING</div>
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => setDraft(s)}>
                {s}
              </button>
            ))}
          </div>
        ) : (
          <div className="vd-chat-messages">
            {chatHistory.map((m, i) => (
              <div
                key={i}
                className={`vd-chat-bubble ${
                  m.role === 'user' ? 'vd-chat-user' : 'vd-chat-model'
                }`}
              >
                {m.role === 'model' ? (
                  m.content ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {m.content}
                    </ReactMarkdown>
                  ) : (
                    <span className="vd-typing">
                      <span /><span /><span />
                    </span>
                  )
                ) : (
                  <span>{m.content}</span>
                )}

                {m.role === 'model' && m.sourcedChunks?.length > 0 && (
                  <details className="vd-chat-sources">
                    <summary>Sources · {m.sourcedChunks.length}</summary>
                    {m.sourcedChunks.map((c, j) => (
                      <div key={j} className="vd-source-item">
                        <span className="vd-source-score">
                          {Math.round((c.relevanceScore || 0) * 100)}%
                        </span>
                        <span>{c.preview}</span>
                      </div>
                    ))}
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        className="vd-chat-form"
        onSubmit={(e) => { e.preventDefault(); submit(); }}
      >
        <textarea
          ref={inputRef}
          className="vd-chat-textarea"
          rows={1}
          placeholder="Ask anything about this document…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isChatLoading}
        />
        <button
          type="submit"
          className="vd-chat-send"
          disabled={!draft.trim() || isChatLoading}
        >
          <Send size={14} style={{ marginRight: 6 }} />
          Send
        </button>
      </form>
    </GlassCard>
  );
};

export default DocumentChat;
