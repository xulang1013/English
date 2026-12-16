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
        script.src = new URL('lesson-' + String(id).padStart(2,'0') + '.js' + (id === 24 ? '?v=hotel-r2' : id === 17 ? '?v=20261211-fix1' : id === 21 ? '?v=20261214-fix1' : ''),base).href;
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
      if(!data?.[key]) { stop(); status.textContent='该录音片段不存在。'; return; }
      const bytes = Uint8Array.from(atob(data[key]),x => x.charCodeAt(0));
      item.url = URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
      const media = item.media = new Audio(item.url);
      media.playbackRate = Number(document.getElementById('speed').value);
      media.preservesPitch = true; media.webkitPreservesPitch = true;
      button.textContent = '■ 停止';
      status.textContent = '正在播放录制音频';
      media.addEventListener('ended',() => { if(serial === here) stop(); },{once:true});
      let failed = false;
      function handleError(error) {
        if (failed || here !== serial) return;
        failed = true; stop();
        if (error?.name === 'NotAllowedError') status.textContent = '音频已载入，请再点一次朗读。';
        else { status.textContent = '录音播放失败：'+(error?.name || '媒体错误')+'。请重试。'; }
      }
      media.addEventListener('error',handleError,{once:true});
      media.play().catch(handleError);
    };
    if (pack(id)) play(pack(id));
    else {button.textContent = '正在载入…'; status.textContent='正在加载录音，请稍候。'; preload(id).then(() => {
      if (serial === here) {stop(); status.textContent='录音已加载，请再点一次播放。';}
    },() => {
      if (serial === here) {stop(); status.textContent='录音加载失败，请检查网络后重试。';}
    });}
  }
  function setRate(rate) { if(active?.media) active.media.playbackRate=rate; }
  window.EnglishAudio = {preload, activate, stop, setRate, covers:eligible};
})();
