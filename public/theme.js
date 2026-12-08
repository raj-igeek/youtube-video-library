(() => {
  const button = document.querySelector('#theme');
  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    button.querySelector('.theme-label').textContent = theme === 'dark' ? 'Dark mode' : 'Light mode';
    button.setAttribute('aria-label', 'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode');
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    try { localStorage.setItem('video-library-theme', theme); } catch {}
  }
  let initial = 'dark';
  try { if (localStorage.getItem('video-library-theme') === 'light') initial = 'light'; } catch {}
  apply(initial);
  button.addEventListener('click', () => apply(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
})();
