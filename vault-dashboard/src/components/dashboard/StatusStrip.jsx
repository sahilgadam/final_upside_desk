import React, { useMemo } from 'react';
import clsx from 'clsx';

const formatTime = (date) =>
  date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

const StatusStrip = ({
  isOnline,
  backendConnected,
  sensorData = '000',
  sessionStart,
  onLockVault,
}) => {
  const status = !isOnline || !backendConnected ? 'offline' : 'online';

  const sensorCount = useMemo(() => {
    const bin = Number(sensorData || 0).toString(2).padStart(3, '0').slice(-3);
    return bin.split('').filter((c) => c === '1').length;
  }, [sensorData]);

  const startedLabel = useMemo(
    () => (sessionStart ? formatTime(new Date(sessionStart)) : '—'),
    [sessionStart],
  );

  return (
    <div className="vd-status-strip" role="status" aria-live="polite">
      <span
        className={clsx(
          'vd-status-dot',
          status === 'online' && 'vd-online',
          status === 'offline' && 'vd-offline',
        )}
      />
      <span>{status === 'online' ? 'VAULT ONLINE' : 'VAULT OFFLINE'}</span>

      <span className="vd-divider-v" />
      <span>{sensorCount} SENSORS ACTIVE</span>

      <span className="vd-divider-v" />
      <span>SESSION STARTED {startedLabel}</span>

      <span className="vd-strip-spacer" />

      <button className="vd-link-button" onClick={onLockVault}>
        LOCK VAULT
      </button>
    </div>
  );
};

export default StatusStrip;
