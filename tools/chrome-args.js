// Chrome flags from plan 7.1: use the real GPU and keep running when the window is behind others.
export const CHROME_ARGS = [
  '--ignore-gpu-blocklist',
  '--enable-gpu-rasterization',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
];
