import React, { useEffect, useState } from 'react';
import GlassCard from '../ui/GlassCard';
import useVaultStore from '../../store/vaultStore';
import useDocumentVault from '../../hooks/useDocumentVault';

const truncate = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s || '');

const formatBytes = (bytes) => {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const inferKind = (mime = '') => {
  if (mime.includes('pdf')) return 'PDF';
  if (mime.startsWith('image/')) return 'IMG';
  if (mime.startsWith('text/')) return 'TXT';
  return 'FILE';
};

const wordCount = (text) =>
  text ? text.trim().split(/\s+/).filter(Boolean).length : 0;

const DocumentInsights = ({ onOpen }) => {
  const documents = useVaultStore((s) => s.documents);
  const lastOpenedDocumentId = useVaultStore((s) => s.lastOpenedDocumentId);
  const selectDocument = useVaultStore((s) => s.selectDocument);
  const { fetchDocumentDetail } = useDocumentVault();
  const [detail, setDetail] = useState(null);

  const target =
    documents.find((d) => d._id === lastOpenedDocumentId) ||
    documents.find((d) => d.processingStatus === 'ready') ||
    documents[0];

  useEffect(() => {
    let cancelled = false;
    if (!target) {
      setDetail(null);
      return undefined;
    }
    (async () => {
      try {
        const d = await fetchDocumentDetail(target._id);
        if (!cancelled) setDetail(d);
      } catch {
        if (!cancelled) setDetail(target);
      }
    })();
    return () => { cancelled = true; };
  }, [target?._id, fetchDocumentDetail]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) {
    return (
      <GlassCard style={{ padding: '16px 18px' }}>
        <div className="vd-label">DOCUMENT INSIGHTS</div>
        <p className="vd-empty-line">No document opened yet.</p>
      </GlassCard>
    );
  }

  const d = detail || target;
  const kind = inferKind(d.mimeType);
  const ocr =
    d.ocrConfidence > 0
      ? `OCR: ${Math.round(d.ocrConfidence)}%`
      : 'Native Text';
  const excerpt = (d.extractedText || '').slice(0, 240);

  return (
    <GlassCard style={{ padding: '16px 18px' }}>
      <div className="vd-label">DOCUMENT INSIGHTS</div>
      <div className="vd-insights-name" style={{ marginTop: 8 }}>
        {truncate(d.originalName, 40)}
      </div>
      <div className="vd-meta-row">
        <span className="vd-meta-pill">{kind}</span>
        <span className="vd-meta-pill">{formatBytes(d.sizeBytes)}</span>
        <span className="vd-meta-pill">{wordCount(d.extractedText)} words</span>
        <span className="vd-meta-pill">{d.chunkCount || 0} chunks</span>
        <span className="vd-meta-pill">{ocr}</span>
      </div>
      {excerpt && <blockquote className="vd-excerpt">{excerpt}</blockquote>}
      <button
        type="button"
        className="vd-mini-button"
        onClick={() => {
          selectDocument(d._id);
          onOpen?.();
        }}
      >
        Open & Ask
      </button>
    </GlassCard>
  );
};

export default DocumentInsights;
