(() => {
  const button = document.getElementById('fullscreenBtn');
  if (!button) return;
  const root = document.documentElement;
  const active = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const enter = root.requestFullscreen || root.webkitRequestFullscreen;
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  const sync = () => {
    button.textContent = tr(active() ? 'Exit full screen' : '⛶ Full screen');
    button.setAttribute('aria-pressed', String(active()));
  };
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  if (!enter || !leave) {
    button.disabled = true;
    button.textContent = tr('Full screen unavailable');
    document.addEventListener('battlelanguage',()=>{button.textContent=tr('Full screen unavailable');});
    return;
  }
  button.addEventListener('click', async () => {
    try {
      if (active()) await leave.call(document);
      else await enter.call(root);
    } catch (error) {
      window.alert(tr('Full screen is unavailable in this browser or window. Try opening the host page directly.'));
    }
    sync();
  });
  document.addEventListener('battlelanguage',sync);
  sync();
})();
