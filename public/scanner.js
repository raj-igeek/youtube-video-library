/* An unobtrusive scanner-style wave field behind the content. */
(() => {
  const canvas = document.getElementById('scanner-bg');
  const context = canvas.getContext('2d');
  if (!context) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, frame = 0, lastFrame = 0, elapsed = 0;

  function resize() {
    width = window.innerWidth; height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (reducedMotion.matches) draw(0);
  }
  function draw(time) {
    context.clearRect(0, 0, width, height);
    const light = document.documentElement.dataset.theme === 'light';
    const spacing = Math.max(29, height / 23);
    const sweep = ((time * 0.026) % (height + 300)) - 150;
    for (let y = -spacing * 2; y < height + spacing * 2; y += spacing) {
      const intensity = Math.exp(-Math.pow((y - sweep) / 105, 2));
      const baseAlpha = light ? 0.11 : 0.13;
      const brightAlpha = light ? 0.16 : 0.39;
      const hue = 257 + intensity * 35;
      context.strokeStyle = `hsla(${hue}, ${light ? 48 : 85}%, ${light ? 42 : 69}%, ${baseAlpha + intensity * brightAlpha})`;
      context.lineWidth = 0.8 + intensity * 0.55;
      context.shadowColor = light ? 'rgba(117,76,177,.16)' : 'rgba(199,103,255,.45)';
      context.shadowBlur = intensity * 11;
      context.beginPath();
      for (let x = -12; x <= width + 12; x += 12) {
        const phase = x / Math.max(width, 500) * Math.PI * 2;
        const wave = Math.sin(phase * 1.55 + y * .006 + time * .00035) * 18 + Math.sin(phase * 2.4 - y * .004 - time * .00023) * 9;
        if (x === -12) context.moveTo(x, y + wave); else context.lineTo(x, y + wave);
      }
      context.stroke();
    }
    context.shadowBlur = 0;
  }
  function tick(now) {
    if (now - lastFrame >= 33) { elapsed = now; draw(elapsed); lastFrame = now; }
    frame = requestAnimationFrame(tick);
  }
  function updateMotion() {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches || document.hidden) draw(elapsed);
    else frame = requestAnimationFrame(tick);
  }
  window.addEventListener('resize', resize, {passive: true});
  document.addEventListener('visibilitychange', updateMotion);
  reducedMotion.addEventListener('change', updateMotion);
  new MutationObserver(() => draw(elapsed)).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  resize(); updateMotion();
})();
