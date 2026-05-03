import { useCallback, useEffect, useRef } from 'react';
import axios from 'axios';
import useVaultStore from '../store/vaultStore';

const useDocumentVault = () => {
  const docServiceUrl = useVaultStore((s) => s.docServiceUrl);
  const setDocuments = useVaultStore((s) => s.setDocuments);
  const setUploading = useVaultStore((s) => s.setUploading);
  const setChatLoading = useVaultStore((s) => s.setChatLoading);
  const addChatMessage = useVaultStore((s) => s.addChatMessage);
  const appendToLastModelMessage = useVaultStore((s) => s.appendToLastModelMessage);
  const attachSourcesToLastModel = useVaultStore((s) => s.attachSourcesToLastModel);
  const setChatHistory = useVaultStore((s) => s.setChatHistory);
  const documents = useVaultStore((s) => s.documents);

  const lastFetch = useRef(0);

  const refreshDocuments = useCallback(async () => {
    try {
      const res = await axios.get(`${docServiceUrl}/api/docs`, { timeout: 5000 });
      setDocuments(res.data?.documents || []);
      lastFetch.current = Date.now();
      return true;
    } catch (err) {
      // Service might not be running locally — fail quietly.
      return false;
    }
  }, [docServiceUrl, setDocuments]);

  // Light polling so the list reflects status changes (processing -> ready)
  useEffect(() => {
    refreshDocuments();
    const id = setInterval(refreshDocuments, 10000);
    return () => clearInterval(id);
  }, [refreshDocuments]);

  const uploadDocument = useCallback(
    async (file, { onProgress } = {}) => {
      setUploading(true);
      try {
        const form = new FormData();
        form.append('file', file);
        const res = await axios.post(`${docServiceUrl}/api/docs/upload`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => {
            if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
          },
        });
        await refreshDocuments();
        return res.data;
      } finally {
        setUploading(false);
      }
    },
    [docServiceUrl, refreshDocuments, setUploading],
  );

  const pollUntilReady = useCallback(
    async (id) => {
      let attempts = 0;
      while (attempts < 90) {
        try {
          const res = await axios.get(`${docServiceUrl}/api/docs/${id}`);
          const doc = res.data?.document;
          if (!doc) return null;
          if (doc.processingStatus === 'ready' || doc.processingStatus === 'error') {
            await refreshDocuments();
            return doc;
          }
        } catch {
          // ignore transient errors
        }
        await new Promise((r) => setTimeout(r, 2000));
        attempts += 1;
      }
      return null;
    },
    [docServiceUrl, refreshDocuments],
  );

  const fetchDocumentDetail = useCallback(
    async (id) => {
      const res = await axios.get(`${docServiceUrl}/api/docs/${id}`);
      return res.data?.document;
    },
    [docServiceUrl],
  );

  const deleteDocument = useCallback(
    async (id) => {
      await axios.delete(`${docServiceUrl}/api/docs/${id}`);
      await refreshDocuments();
    },
    [docServiceUrl, refreshDocuments],
  );

  const loadChatHistory = useCallback(
    async (documentId) => {
      try {
        const res = await axios.get(`${docServiceUrl}/api/chat/history/${documentId}`);
        const msgs = res.data?.messages || [];
        setChatHistory(msgs);
      } catch {
        setChatHistory([]);
      }
    },
    [docServiceUrl, setChatHistory],
  );

  const clearChatHistory = useCallback(
    async (documentId) => {
      await axios.delete(`${docServiceUrl}/api/chat/history/${documentId}`);
      setChatHistory([]);
    },
    [docServiceUrl, setChatHistory],
  );

  /**
   * Streams a chat answer via SSE. Falls back to non-streaming if the response
   * isn't a stream. Pushes a placeholder model message first, then appends
   * tokens as they arrive.
   */
  const askQuestion = useCallback(
    async (documentId, question) => {
      addChatMessage({ role: 'user', content: question, timestamp: Date.now() });
      addChatMessage({ role: 'model', content: '', timestamp: Date.now(), sourcedChunks: [] });
      setChatLoading(true);

      try {
        const res = await fetch(`${docServiceUrl}/api/chat/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId, question }),
        });

        if (!res.ok || !res.body) {
          throw new Error('Failed to reach docs service');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let idx;
          while ((idx = buffer.indexOf('\n\n')) !== -1) {
            const raw = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 2);
            const line = raw.trim();
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (payload === '[DONE]') return;
            try {
              const evt = JSON.parse(payload);
              if (evt.token) appendToLastModelMessage(evt.token);
              if (evt.sources) attachSourcesToLastModel(evt.sources);
              if (evt.error) appendToLastModelMessage(`\n\n_Error: ${evt.error}_`);
            } catch {
              // skip malformed payload
            }
          }
        }
      } catch (err) {
        appendToLastModelMessage(
          `\n\n_The document service is unreachable. Make sure vault-docs-service is running on port 4000._`,
        );
      } finally {
        setChatLoading(false);
      }
    },
    [docServiceUrl, addChatMessage, appendToLastModelMessage, attachSourcesToLastModel, setChatLoading],
  );

  return {
    documents,
    refreshDocuments,
    uploadDocument,
    pollUntilReady,
    fetchDocumentDetail,
    deleteDocument,
    loadChatHistory,
    clearChatHistory,
    askQuestion,
  };
};

export default useDocumentVault;
