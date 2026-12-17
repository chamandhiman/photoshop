import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import styles from './ChannelsPanel.module.css';

const CHANNEL_DEFS = [
  { id: 'rgb', label: 'RGB', shortcut: 'Ctrl+2', swatchClass: 'swatchRgb', isComposite: true },
  { id: 'red', label: 'Red', shortcut: 'Ctrl+3', swatchClass: 'swatchRed' },
  { id: 'green', label: 'Green', shortcut: 'Ctrl+4', swatchClass: 'swatchGreen' },
  { id: 'blue', label: 'Blue', shortcut: 'Ctrl+5', swatchClass: 'swatchBlue' },
  { id: 'alpha', label: 'Alpha 1', shortcut: 'Ctrl+6', swatchClass: 'swatchAlpha' },
];

export function ChannelsPanel({
  hasImage = false,
  currentWidth = 0,
  currentHeight = 0,
  hasAlpha = true,
}) {
  const [visibleChannels, setVisibleChannels] = useState({
    red: true,
    green: true,
    blue: true,
    alpha: true,
  });
  const [activeChannel, setActiveChannel] = useState('rgb');

  const channels = hasAlpha
    ? CHANNEL_DEFS
    : CHANNEL_DEFS.filter((ch) => ch.id !== 'alpha');

  const allRgbVisible = visibleChannels.red && visibleChannels.green && visibleChannels.blue;

  const handleToggle = (id) => {
    if (id === 'rgb') {
      const next = !allRgbVisible;
      setVisibleChannels((prev) => ({ ...prev, red: next, green: next, blue: next }));
      return;
    }
    setVisibleChannels((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!hasImage) {
    return (
      <div className={styles.emptyState} data-testid="channels-panel">
        <span>Open or create a document to inspect color channels.</span>
      </div>
    );
  }

  return (
    <div className={styles.channelsPanel} data-testid="channels-panel">
      <div className={styles.metaBar}>
        <span>sRGB · 8-bit</span>
        <span>
          {currentWidth} × {currentHeight} px
        </span>
      </div>

      <div className={styles.list} role="listbox" aria-label="Color Channels">
        {channels.map((ch) => {
          const isVis = ch.isComposite ? allRgbVisible : Boolean(visibleChannels[ch.id]);
          const isSelected = activeChannel === ch.id;
          return (
            <div
              key={ch.id}
              role="option"
              aria-selected={isSelected}
              className={`${styles.channelRow} ${isSelected ? styles.channelRowActive : ''}`}
              onClick={() => setActiveChannel(ch.id)}
              data-testid={`channel-row-${ch.id}`}
            >
              <button
                type="button"
                className={`${styles.eyeBtn} ${!isVis ? styles.eyeBtnOff : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggle(ch.id);
                }}
                aria-label={`${isVis ? 'Hide' : 'Show'} ${ch.label} channel`}
                data-testid={`channel-eye-${ch.id}`}
              >
                {isVis ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>

              <span className={`${styles.swatch} ${styles[ch.swatchClass]}`} aria-hidden="true" />
              <span className={styles.channelName}>{ch.label}</span>
              <span className={styles.shortcut}>{ch.shortcut}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
