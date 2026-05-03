import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, ShieldAlert, Lock, Unlock, Zap, Server, Activity, ShieldHalf, KeyRound, Timer } from 'lucide-react';
import IrisTransition from './IrisTransition';
import useGlitchEffect from './hooks/useGlitchEffect.jsx';
import useVaultLogs from './hooks/useVaultLogs.js';
import useVaultStore from './store/vaultStore';
import LockScene from './components/lock/LockScene.jsx';
import AccessGranted from './components/lock/AccessGranted.jsx';
import ScanlineOverlay from './components/ui/ScanlineOverlay.jsx';
import StatusStrip from './components/dashboard/StatusStrip.jsx';
import TalkToDocuments from './components/dashboard/TalkToDocuments.jsx';
import QuickActions from './components/dashboard/QuickActions.jsx';
import DocumentInsights from './components/dashboard/DocumentInsights.jsx';
import RecentActivity from './components/dashboard/RecentActivity.jsx';
import DocumentVault from './components/documents/DocumentVault.jsx';
import GlassCard from './components/ui/GlassCard.jsx';
import OtpFallback from './OtpFallback.jsx'; // <-- Imported the new OTP component
import './index.css';

// Automatically removes double slashes from the URL
const _rawUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
const BACKEND_URL = _rawUrl.endsWith('/') ? _rawUrl.slice(0, -1) : _rawUrl;
const MOCK_MODE = false;
const INACTIVITY_TIMEOUT = 30;

const App = () => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [showIris, setShowIris] = useState(false);
  const [showGrantedText, setShowGrantedText] = useState(false);
  const { triggerGlitch, GlitchOverlay } = useGlitchEffect();
  const [accessStatus, setAccessStatus] = useState('LOCKED');
  const [sensorData, setSensorData] = useState('000');
  const [isOnline, setIsOnline] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState(INACTIVITY_TIMEOUT);
  const [logs, setLogs] = useState([]);
  const [sessionStart, setSessionStart] = useState(null);
  const [activityExpanded, setActivityExpanded] = useState(false);
  const { logs: backendLogs, isConnected: backendConnected } = useVaultLogs();

  const lockSceneRef = useRef(null);
  const docsVaultRef = useRef(null);
  const activityRef = useRef(null);

  const setUnlockedInStore = useVaultStore((s) => s.setUnlocked);
  const showSensorDropdown = useVaultStore((s) => s.showSensorDropdown);
  const setSensorDropdown = useVaultStore((s) => s.setSensorDropdown);

  // Sync local unlocked state to Zustand
  useEffect(() => {
    setUnlockedInStore(isUnlocked);
    if (isUnlocked && !sessionStart) setSessionStart(Date.now());
    if (!isUnlocked) setSessionStart(null);
  }, [isUnlocked, setUnlockedInStore, sessionStart]);

  const mergedLogs = useMemo(() => {
    const combined = [...logs, ...backendLogs];
    const seen = new Set();
    return combined.filter(l => {
      const key = `${l.action}-${l.time}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 20);
  }, [logs, backendLogs]);

  useEffect(() => {
    const interval = setInterval(async () => {
      if (MOCK_MODE) return;
      try {
        const res = await fetch(`${BACKEND_URL}/api/status`);
        if (res.ok) {
          const data = await res.json();
          const sText = Array.isArray(data.v0) ? data.v0[0] : data.v0;
          const sVal = Array.isArray(data.v1) ? data.v1[0] : data.v1;

          setIsOnline(true);
          handleNewData(sText, sVal);
        } else {
          setIsOnline(false);
        }
      } catch (err) {
        setIsOnline(false);
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [isUnlocked, accessStatus]);

  useEffect(() => {
    let timer;
    if (isUnlocked) {
      timer = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleLock();
            return INACTIVITY_TIMEOUT;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isUnlocked]);

  useEffect(() => {
    const handleActivity = () => {
      if (isUnlocked) setTimeRemaining(INACTIVITY_TIMEOUT);
    };
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);
    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
    };
  }, [isUnlocked]);

  const handleNewData = (newStatus, newValue) => {
    setSensorData(String(newValue));
    if (newStatus !== accessStatus) {
      setAccessStatus(newStatus);
      if (newStatus === 'ACCESS GRANTED' && !isUnlocked) {
        // Run the mechanical lock sequence first; IrisTransition fires inside
        // its onGrantedComplete callback.
        if (lockSceneRef.current?.runGrantedSequence) {
          lockSceneRef.current.runGrantedSequence();
        } else {
          setShowIris(true);
        }
        addLog('ACCESS GRANTED', true);
      } else if (newStatus === 'ACCESS DENIED' && !isUnlocked) {
        triggerGlitch();
        if (lockSceneRef.current?.runDeniedSequence) {
          lockSceneRef.current.runDeniedSequence();
        }
        addLog('ACCESS DENIED', false);
      }
    }
  };

  const addLog = (action, isSuccess) => {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => [{ time, action, isSuccess }, ...prev].slice(0, 10));
  };

  const handleLock = () => {
    setIsUnlocked(false);
    setShowIris(false);
    setShowGrantedText(false);
    setAccessStatus('LOCKED');
    if (!MOCK_MODE) {
      fetch(`${BACKEND_URL}/api/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: 'LOCKED', pin: 'V0' }),
      }).catch(console.error);
    }
  };

  const mockSuccess = () => handleNewData('ACCESS GRANTED', '111');
  const mockFail = () => handleNewData('ACCESS DENIED', '000');

  // Lock scene callbacks chain into IrisTransition
  const handleGrantedSequence = (phase) => {
    if (phase === 'text') setShowGrantedText(true);
    if (phase === 'iris') {
      setShowIris(true);
      // The text overlay fades naturally as the iris covers everything
      setTimeout(() => setShowGrantedText(false), 600);
    }
  };

  const scrollToDocs = () => {
    docsVaultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const focusUploader = () => {
    scrollToDocs();
    setTimeout(() => docsVaultRef.current?.focusDropzone(), 350);
  };

  const expandActivity = () => {
    setActivityExpanded((v) => !v);
    setTimeout(() => activityRef.current?.scrollIntoView?.({
      behavior: 'smooth', block: 'center'
    }), 200);
  };

  return (
    <div className="vd-app-shell app-wrapper">
      {GlitchOverlay}
      <ScanlineOverlay />

      {/* The 3D lock scene sits behind the existing LockScreen UI when locked */}
      {!isUnlocked && (
        <LockScene
          ref={lockSceneRef}
          onGrantedComplete={handleGrantedSequence}
        />
      )}

      <AccessGranted visible={showGrantedText} />

      <style>{`
        .dashboard-enter { animation: dashEnter 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes dashEnter {
          from { opacity: 0; transform: translateY(32px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        /* Legacy dashboard markup is preserved but visually replaced by the
           new zone layout. Keep it mounted so existing logic still runs. */
        .vd-legacy-dashboard { display: none !important; }
      `}</style>

      <IrisTransition
        isOpen={showIris}
        onComplete={() => { setIsUnlocked(true); setShowIris(false); }}
      />

      <motion.div
        className="ambient-glow"
        animate={{
          background: isUnlocked
            ? 'radial-gradient(circle at 50% 50%, rgba(110, 231, 183, 0.04) 0%, rgba(7, 8, 12, 0) 70%)'
            : accessStatus === 'ACCESS DENIED'
              ? 'radial-gradient(circle at 50% 50%, rgba(248, 113, 113, 0.06) 0%, rgba(7, 8, 12, 0) 70%)'
              : 'radial-gradient(circle at 50% 50%, rgba(147, 197, 253, 0.025) 0%, rgba(7, 8, 12, 0) 70%)'
        }}
        transition={{ duration: 1 }}
      />

      <AnimatePresence mode="wait">
        {!isUnlocked ? (
          <LockScreen
            key="lock-screen"
            status={accessStatus}
            onMockSuccess={mockSuccess}
            onMockFail={mockFail}
            // 👇 Pass the mockSuccess function to trigger normal unlock animations
            onOtpSuccess={mockSuccess} 
          />
        ) : (
          <motion.div
            key="dashboard-container"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            style={{ width: '100%', position: 'relative', zIndex: 5, paddingTop: 24 }}
          >
            <div className="vd-dashboard">
              <StatusStrip
                isOnline={isOnline}
                backendConnected={backendConnected}
                sensorData={sensorData}
                sessionStart={sessionStart}
                onLockVault={handleLock}
              />

              <div className="vd-zone-primary">
                <TalkToDocuments onNavigateToDocs={scrollToDocs} />
                <QuickActions
                  onUpload={focusUploader}
                  onViewDocs={scrollToDocs}
                  onViewActivity={expandActivity}
                />
              </div>

              {showSensorDropdown && (
                <GlassCard style={{ padding: 14 }}>
                  <div className="vd-label" style={{ marginBottom: 8 }}>SENSOR STATUS</div>
                  <div className="vd-sensor-dropdown">
                    {[0, 1, 2].map((idx) => {
                      const bin = Number(sensorData).toString(2).padStart(3, '0').slice(-3);
                      const on = bin[idx] === '1';
                      return (
                        <div key={idx} className="vd-sensor-row">
                          <span>SENSOR T{idx + 1}</span>
                          <span className={on ? 'vd-on' : 'vd-off'}>
                            {on ? 'ACTIVE' : 'IDLE'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </GlassCard>
              )}

              <div className="vd-zone-secondary">
                <DocumentInsights onOpen={scrollToDocs} />
                <RecentActivity
                  ref={activityRef}
                  logs={mergedLogs}
                  expanded={activityExpanded}
                />
              </div>

              <DocumentVault ref={docsVaultRef} />
            </div>

            {/* Legacy dashboard kept mounted (display:none) so any existing
                interactions, polling consumers, or refs continue to work. */}
            <div className="vd-legacy-dashboard" aria-hidden>
              <Dashboard
                onLock={handleLock}
                timeRemaining={timeRemaining}
                isOnline={isOnline}
                sensorData={sensorData}
                logs={mergedLogs}
                backendConnected={backendConnected}
                url={BACKEND_URL}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// 👇 Added onOtpSuccess to props
const LockScreen = ({ status, onMockSuccess, onMockFail, onOtpSuccess }) => {
  const isDenied = status === 'ACCESS DENIED';
  return (
    <motion.div
      className="lock-view"
      style={{ position: 'relative', zIndex: 5 }}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1, x: isDenied ? [-10, 10, -10, 10, 0] : 0 }}
      exit={{ opacity: 0, scale: 1.05, filter: 'blur(10px)' }}
    >
      {/* The 3D lock now occupies the visual space — show only metadata text */}
      <div style={{ height: 320 }} />
      <h1 className="title" style={{ fontSize: '2.4rem' }}>
        {isDenied ? 'ACCESS DENIED' : 'VAULT LOCKED'}
      </h1>
      <p className="subtitle" style={{ marginBottom: '1.5rem' }}>
        {isDenied
          ? 'Cryptographic sequence rejected.'
          : 'Awaiting cryptographic Morse sequence…'}
      </p>
      <div className="security-badge"><ShieldHalf size={16} /> MAXIMUM SECURITY LEVEL</div>
      
      {/* 👇 Added the OTP Fallback Component right here 👇 */}
      <div style={{ marginTop: '2rem' }}>
        <OtpFallback onUnlock={onOtpSuccess} />
      </div>

      {MOCK_MODE && (
        <div className="mock-controls">
          <button onClick={onMockSuccess} className="btn-mock success">Mock Grant</button>
          <button onClick={onMockFail} className="btn-mock fail">Mock Deny</button>
        </div>
      )}
    </motion.div>
  );
};

const Dashboard = ({ onLock, timeRemaining, isOnline, sensorData, logs, backendConnected, url }) => {
  const [sending, setSending] = React.useState(false);
  const [controlMsg, setControlMsg] = React.useState(null);
  const [lastCmd, setLastCmd] = React.useState(null);

  const sendControl = async (value) => {
    setSending(true);
    setControlMsg(null);
    const label = value === 1 ? 'unlock' : 'lock';
    setLastCmd(label);
    try {
      const res = await fetch(`${url}/api/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value, pin: 'V2' }),
      });
      const data = await res.json();
      if (res.ok) setControlMsg({ text: `✅ Command sent: ${label.toUpperCase()}`, ok: true });
      else setControlMsg({ text: `❌ Backend error: ${data.error}`, ok: false });
    } catch (err) { setControlMsg({ text: `❌ Network error: ${err.message}`, ok: false }); }
    finally { setSending(false); setTimeout(() => setControlMsg(null), 4000); }
  };

  return (
    <motion.div className="dashboard-view" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <nav className="glass-nav">
        <div className="brand"><ShieldCheck className="accent-green" size={28} /> DIGITAL VAULT</div>
        <div className="nav-actions">
          <div className="timer"><Timer size={16} /> {timeRemaining}s</div>
          <div className={`badge ${backendConnected ? 'badge-green' : 'badge-red'}`}><Server size={12} /> {backendConnected ? 'Backend ✓' : 'Backend ✗'}</div>
          <button onClick={onLock} className="btn-glass primary"><Lock size={16} /> Lock Now</button>
        </div>
      </nav>
      <div className="bento-grid">
        <div className="bento-card col-span-1 row-span-2 glass-panel center-content">
          <Unlock size={64} className="status-icon green-glow" />
          <h2 className="status-text accent-green">ACCESS GRANTED</h2>
          <p className="dim-text">Vault is securely open</p>
        </div>
        <div className="bento-card col-span-1 glass-panel">
          <h3 className="card-title"><Server size={18}/> System Telemetry</h3>
          <div className="telemetry-list">
            <div className="t-row"><span className="dim-text">Connection</span><span className={`badge ${isOnline ? 'badge-green' : 'badge-red'}`}>{isOnline ? 'Online' : 'Offline'}</span></div>
            <div className="t-row"><span className="dim-text">Encryption</span><span className="badge badge-blue">AES-256</span></div>
          </div>
        </div>
        <div className="bento-card col-span-1 glass-panel">
          <h3 className="card-title"><Zap size={18}/> Active Sensors</h3>
          <div className="sensor-array">
            {[0, 1, 2].map((idx) => {
              const binStr = Number(sensorData).toString(2).padStart(3, '0').slice(-3);
              const isActive = binStr[idx] === '1';
              return (
                <div key={idx} className="sensor-node">
                  <motion.div className={`sensor-light ${isActive ? 'active' : ''}`} animate={{ boxShadow: isActive ? '0 0 20px rgba(255, 204, 0, 0.8)' : 'none' }} />
                  <span>T{idx+1}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="bento-card col-span-2 glass-panel">
          <h3 className="card-title"><Activity size={18}/> Activity Log</h3>
          <div className="logs-container">
            {logs.length === 0 ? <p className="dim-text text-center">No recent activity.</p> : logs.map((log, i) => (
              <div key={i} className={`log-row ${log.isSuccess ? 'border-green' : 'border-red'}`}>
                <span>{log.action}</span><span className="dim-text text-small">{log.time}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bento-card col-span-2 glass-panel">
          <h3 className="card-title"><KeyRound size={18}/> Vault Control Panel</h3>
          <div className="control-panel">
            <motion.button className="btn-control unlock" whileTap={{ scale: 0.95 }} disabled={sending} onClick={() => sendControl(1)}>
              {sending && lastCmd === 'unlock' ? '⏳ Sending...' : <><Unlock size={18} /> Unlock (V2=1)</>}
            </motion.button>
            <motion.button className="btn-control lock" whileTap={{ scale: 0.95 }} disabled={sending} onClick={() => sendControl(0)}>
              {sending && lastCmd === 'lock' ? '⏳ Sending...' : <><Lock size={18} /> Lock (V2=0)</>}
            </motion.button>
          </div>
          {controlMsg && <div className={`control-feedback ${controlMsg.ok ? 'ok' : 'err'}`}>{controlMsg.text}</div>}
        </div>
      </div>
    </motion.div>
  );
};

export default App;