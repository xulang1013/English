(() => {
  const source = new URL(document.currentScript.src);
  const base = new URL('.', source);
  const through = Number(source.searchParams.get('through')) || 14;
  let active, serial = 0;
  const requests = new Map();
  const pack = id => window.EnglishAudioPacks?.[id];
  const eligible = id => Number.isInteger(id) && id >= 1 && id <= through;
  function preload(id) {
    if (!eligible(id) || pack(id)) return Promise.resolve(pack(id));
    if (!requests.has(id)) {
      const pending = new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = new URL('lesson-' + String(id).padStart(2,'0') + '.js' + (id === 17 ? '?v=20261211-fix1' : id === 21 ? '?v=20261214-fix1' : ''),base).href;
        const finish = () => { clearTimeout(timer); script.remove(); };
        const timer = setTimeout(() => { finish(); reject(new Error('Audio load timed out')); },30000);
        script.onload = () => { finish(); pack(id) ? resolve(pack(id)) : reject(new Error('Audio pack empty')); };
        script.onerror = () => { finish(); reject(new Error('Audio load failed')); };
        document.head.append(script);
      }).finally(() => requests.delete(id));
      requests.set(id,pending);
    }
    return requests.get(id);
  }
  function stop() {
    ++serial;
    if (active) {
      active.media?.pause();
      if (active.url) URL.revokeObjectURL(active.url);
      active.button.textContent = active.label;
      active = undefined;
    }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  function activate(button,id,key,fallback) {
    if (active?.button === button) { stop(); return; }
    stop();
    if (!eligible(id)) { fallback(); return; }
    const here = serial, item = {button, label:button.textContent};
    active = item;
    const status = document.getElementById('audio-status');
    status.textContent = '';
    const play = data => {
      if(here !== serial) return;
      if(!data?.[key]) { stop(); fallback(); return; }
      const bytes = Uint8Array.from(atob(data[key]),x => x.charCodeAt(0));
      item.url = URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
      const media = item.media = new Audio(item.url);
      media.playbackRate = Number(document.getElementById('speed').value);
      media.preservesPitch = true; media.webkitPreservesPitch = true;
      button.textContent = '■ 停止';
      media.addEventListener('ended',() => { if(serial === here) stop(); },{once:true});
      let failed = false;
      function handleError(error) {
        if (failed || here !== serial) return;
        failed = true; stop();
        if (error?.name === 'NotAllowedError') status.textContent = '音频已载入，请再点一次朗读。';
        else { status.textContent = '暂时无法播放录音，已切换到设备朗读。'; fallback(); }
      }
      media.addEventListener('error',handleError,{once:true});
      media.play().catch(handleError);
    };
    if (pack(id)) play(pack(id));
    else {button.textContent = '正在载入…'; preload(id).then(play,() => {
      if (serial === here) {stop(); status.textContent = '录音未载入，已切换到设备朗读。'; fallback();}
    });}
  }
  function setRate(rate) { if(active?.media) active.media.playbackRate=rate; }
  window.EnglishAudio = {preload, activate, stop, setRate, covers:eligible};
})();
