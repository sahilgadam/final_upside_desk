import React, { useState } from 'react';
import GlassCard from '../ui/GlassCard';
import useVaultStore from '../../store/vaultStore';

const STARTERS = [
  'Summarize the latest file',
  'What are the key figures?',
  'List all defined terms',
];

const TalkToDocuments = ({ onNavigateToDocs }) => {
  const documents = useVaultStore((s) => s.documents);
  const lastOpenedDocumentId = useVaultStore((s) => s.lastOpenedDocumentId);
  const selectDocument = useVaultStore((s) => s.selectDocument);
  const setPrefilledQuestion = useVaultStore((s) => s.setPrefilledQuestion);
  const [draft, setDraft] = useState('');

  const hasDocuments = documents.length > 0;

  const handleSend = (questionOverride) => {
    const question = (questionOverride ?? draft).trim();
    if (!question) return;
    if (!hasDocuments) {
      onNavigateToDocs?.();
      return;
    }
    // Pick the most recently opened document, fallback to the newest one
    const target =
      documents.find((d) => d._id === lastOpenedDocumentId) ||
      documents.find((d) => d.processingStatus === 'ready') ||
      documents[0];
    if (target) {
      selectDocument(target._id);
      setPrefilledQuestion(question);
    }
    setDraft('');
    onNavigateToDocs?.();
  };

  return (
    <GlassCard className="vd-talk-panel">
      <span className="vd-talk-accent" />

      <div className="vd-label vd-label-accent">TALK TO YOUR DOCUMENTS</div>

      {hasDocuments ? (
        <>
          <input
            className="vd-talk-input"
            placeholder="Ask a question about any document…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSend();
              }
            }}
          />

          <div className="vd-pill-row">
            {STARTERS.map((p) => (
              <button
                key={p}
                className="vd-pill"
                type="button"
                onClick={() => setDraft(p)}
              >
                {p}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontSize: 13, color: 'var(--vd-text-muted)', margin: 0 }}>
            Upload a document below to start.
          </p>
          <button
            type="button"
            className="vd-mini-button"
            onClick={onNavigateToDocs}
          >
            Upload Now
          </button>
        </div>
      )}
    </GlassCard>
  );
};

export default TalkToDocuments;
