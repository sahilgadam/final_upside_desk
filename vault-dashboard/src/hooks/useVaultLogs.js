import { useState, useEffect } from 'react';

// Automatically removes double slashes
const _rawUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
const BACKEND_URL = _rawUrl.endsWith('/') ? _rawUrl.slice(0, -1) : _rawUrl;

const useVaultLogs = () => {
  const [logs, setLogs] = useState([]);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        // FIXED: Added /api/ to the path
        const res = await fetch(`${BACKEND_URL}/api/logs`);
        if (res.ok) {
          const data = await res.json();
          setLogs(data.logs || []);
          setIsConnected(true);
        } else {
          setIsConnected(false);
        }
      } catch (err) {
        setIsConnected(false);
      }
    };

    fetchLogs();
    const interval = setInterval(fetchLogs, 2000);
    return () => clearInterval(interval);
  }, []);

  return { logs, isConnected };
};

export default useVaultLogs;