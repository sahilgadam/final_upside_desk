import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import useVaultStore from '../../store/vaultStore';
import useDocumentVault from '../../hooks/useDocumentVault';

const truncate = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s || '');

const DocumentViewer = () => {
  const docServiceUrl = useVaultStore((s) => s.docServiceUrl);
  const selectedDocumentId = useVaultStore((s) => s.selectedDocumentId);
  const { fetchDocumentDetail } = useDocumentVault();
  const [doc, setDoc] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pdfError, setPdfError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!selectedDocumentId) {
      setDoc(null);
      return undefined;
    }
    (async () => {
      try {
        const d = await fetchDocumentDetail(selectedDocumentId);
        if (!cancelled) {
          setDoc(d);
          setPdfError(false);
          setZoom(1);
        }
      } catch {
        if (!cancelled) setDoc(null);
      }
    })();
    return () => { cancelled = true; };
  }, [selectedDocumentId, fetchDocumentDetail]);

  if (!selectedDocumentId) {
    return (
      <GlassCard className="vd-pane">
        <div className="vd-label">VIEWER</div>
        <p className="vd-empty-line">Open a document to preview it here.</p>
      </GlassCard>
    );
  }

  if (!doc) {
    return (
      <GlassCard className="vd-pane">
        <div className="vd-label">VIEWER</div>
        <p className="vd-empty-line">Loading…</p>
      </GlassCard>
    );
  }

  const fileUrl = `${docServiceUrl}/api/docs/${doc._id}/file`;
  const isPdf = doc.mimeType?.includes('pdf');
  const isImage = doc.mimeType?.startsWith('image/');
  const isText = doc.mimeType?.startsWith('text/') || doc.mimeType?.includes('markdown');

  const ocr = doc.ocrConfidence > 0
    ? `OCR: ${Math.round(doc.ocrConfidence)}%`
    : 'Native Text';

  return (
    <GlassCard className="vd-pane">
      <div className="vd-pane-head">
        <div style={{ minWidth: 0 }}>
          <div className="vd-label">VIEWER</div>
          <div className="vd-insights-name" style={{ marginTop: 4 }}>
            {truncate(doc.originalName, 60)}
          </div>
          <div className="vd-meta-row">
            <span className="vd-meta-pill">{ocr}</span>
            <span className="vd-meta-pill">
              {(doc.extractedText || '').length.toLocaleString()} chars
            </span>
            <span className="vd-meta-pill">{doc.chunkCount || 0} chunks</span>
          </div>
        </div>
      </div>

      <div className="vd-pane-body">
        <div className="vd-viewer-frame" style={{ minHeight: 420 }}>
          {isImage ? (
            <img
              src={fileUrl}
              alt={doc.originalName}
              style={{ transform: `scale(${zoom})`, transition: 'transform 200ms ease' }}
            />
          ) : isPdf && !pdfError ? (
            <iframe
              title={doc.originalName}
              src={fileUrl}
              style={{ width: '100%', height: '100%', minHeight: 480, border: 'none', borderRadius: 8 }}
              onError={() => setPdfError(true)}
            />
          ) : isText ? (
            <div style={{
              width: '100%',
              maxHeight: 520,
              overflow: 'auto',
              fontSize: 13,
              lineHeight: 1.6,
              color: 'var(--vd-text-primary)',
              fontFamily: 'var(--vd-font-mono)',
              padding: 8,
            }}>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {doc.extractedText || ''}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="vd-empty-line">Preview not available for this file type.</div>
          )}
        </div>

        {isImage && (
          <div className="vd-viewer-controls">
            <button
              type="button"
              className="vd-icon-button"
              onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))}
            >
              <ZoomOut size={14} />
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="vd-icon-button"
              onClick={() => setZoom((z) => Math.min(2.5, z + 0.2))}
            >
              <ZoomIn size={14} />
            </button>
          </div>
        )}
        {isPdf && (
          <div className="vd-viewer-controls">
            <ChevronLeft size={14} />
            <span>PDF preview</span>
            <ChevronRight size={14} />
          </div>
        )}
      </div>
    </GlassCard>
  );
};

export default DocumentViewer;
