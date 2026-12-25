// Some browsers block storage in private windows or inside other apps, and then merely reading it throws. The game
// still works there: it keeps its notes in memory and forgets them when the tab closes.
for (const kind of ['localStorage', 'sessionStorage'])
  try {
    window[kind].wlTest = '1';
    delete window[kind].wlTest;
  } catch {
    Object.defineProperty(window, kind, { value: {}, configurable: true });
  }
