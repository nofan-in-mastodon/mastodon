import { setupCustomEmojiPreview } from './utils/custom_emoji_preview';
import { setupLinkListeners } from './utils/links';

export function start() {
  setupCustomEmojiPreview();
  setupLinkListeners();
  const setupSnow = () => {
    if (document.body.dataset.nofanSnowEnabled === 'true') {
      void import('./features/snow_effect').then(({ setupSnowEffect }) => {
        setupSnowEffect();
      });
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupSnow, { once: true });
  } else {
    setupSnow();
  }
}
