(function () {
  try {
    var saved = localStorage.getItem('jk_theme');
    var mode = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
    var resolved = mode;
    if (mode === 'system') {
      resolved =
        window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    }
    var root = document.documentElement;
    root.dataset.theme = resolved;
    root.style.colorScheme = resolved;
    if (window.GhostkitAndroid && typeof window.GhostkitAndroid.setTheme === 'function') {
      window.GhostkitAndroid.setTheme(resolved);
    }
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.style.colorScheme = 'dark';
  }
})();
