import React from 'react';
import { FileText, Image as ImageIcon, FileType, Trash2, Eye } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import useVaultStore from '../../store/vaultStore';
import useDocumentVault from '../../hooks/useDocumentVault';

const truncate = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s || '');

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const relativeDate = (iso) => {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  return new Date(iso).toLocaleDateString();
};

const iconFor = (mime = '') => {
  if (mime.includes('pdf')) return { Icon: FileText, kindClass: 'vd-pdf' };
  if (mime.startsWith('image/')) return { Icon: ImageIcon, kindClass: 'vd-img' };
  return { Icon: FileType, kindClass: 'vd-text' };
};

const StatusBadge = ({ status }) => {
  if (status === 'ready')
    return <span className="vd-status-badge vd-ready">Ready</span>;
  if (status === 'error')
    return <span className="vd-status-badge vd-error">Error</span>;
  return <span className="vd-status-badge vd-processing">Processing</span>;
};

const DocumentList = () => {
  const documents = useVaultStore((s) => s.documents);
  const selectDocument = useVaultStore((s) => s.selectDocument);
  const selectedDocumentId = useVaultStore((s) => s.selectedDocumentId);
  const { deleteDocument } = useDocumentVault();

  const handleDelete = async (e, id, name) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${name}" and its conversations?`)) return;
    try { await deleteDocument(id); } catch { /* ignore */ }
  };

  if (!documents || documents.length === 0) {
    return (
      <GlassCard style={{ padding: 16 }}>
        <div className="vd-label" style={{ marginBottom: 10 }}>YOUR DOCUMENTS</div>
        <p className="vd-empty-line">Your vault is empty.</p>
      </GlassCard>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="vd-label">YOUR DOCUMENTS · {documents.length}</div>
      <div className="vd-doc-grid">
        {documents.map((d) => {
          const { Icon, kindClass } = iconFor(d.mimeType);
          const selected = selectedDocumentId === d._id;
          return (
            <GlassCard
              key={d._id}
              interactive
              className="vd-doc-card"
              style={
                selected
                  ? { borderColor: 'rgba(110, 231, 183, 0.45)' }
                  : undefined
              }
              onClick={() => selectDocument(d._id)}
            >
              <div className="vd-doc-card-head">
                <span className={`vd-doc-icon ${kindClass}`}>
                  <Icon size={16} />
                </span>
                <span className="vd-doc-name">{truncate(d.originalName, 40)}</span>
              </div>

              <div className="vd-doc-foot">
                <span>{formatBytes(d.sizeBytes)}</span>
                <span>{relativeDate(d.uploadedAt)}</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 8,
                }}
              >
                <StatusBadge status={d.processingStatus} />
                <div className="vd-doc-actions">
                  <button
                    type="button"
                    className="vd-icon-button"
                    title="Open"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectDocument(d._id);
                    }}
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    type="button"
                    className="vd-icon-button vd-danger"
                    title="Delete"
                    onClick={(e) => handleDelete(e, d._id, d.originalName)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
};

export default DocumentList;
