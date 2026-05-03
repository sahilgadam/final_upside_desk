import React from 'react';
import { Upload, FolderOpen, Activity, Cpu } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import useVaultStore from '../../store/vaultStore';

const QuickActions = ({ onUpload, onViewDocs, onViewActivity }) => {
  const toggleSensorDropdown = useVaultStore((s) => s.toggleSensorDropdown);
  const showSensorDropdown = useVaultStore((s) => s.showSensorDropdown);

  const tiles = [
    { key: 'upload',  icon: <Upload size={18} />,    label: 'Upload Document',  onClick: onUpload },
    { key: 'view',    icon: <FolderOpen size={18} />, label: 'View Documents',   onClick: onViewDocs },
    { key: 'sensors', icon: <Cpu size={18} />,        label: 'Sensor Status',    onClick: toggleSensorDropdown },
    { key: 'log',     icon: <Activity size={18} />,   label: 'Activity Log',     onClick: onViewActivity },
  ];

  return (
    <GlassCard className="vd-quick-grid">
      {tiles.map((t) => (
        <button
          key={t.key}
          type="button"
          className="vd-quick-tile"
          onClick={t.onClick}
          aria-pressed={t.key === 'sensors' ? showSensorDropdown : undefined}
        >
          <span className="vd-quick-tile-icon">{t.icon}</span>
          <span className="vd-quick-tile-label">{t.label}</span>
        </button>
      ))}
    </GlassCard>
  );
};

export default QuickActions;
