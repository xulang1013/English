(() => {
  const source = new URL(document.currentScript.src);
  const base = new URL('.', source);
  const through = Number(source.searchParams.get('through')) || 14;
  let ctx, active, serial = 0;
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
      clearTimeout(active.timer);
      active.node?.stop();
      active.media?.pause();
      document.getElementById('audio-status').textContent='';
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
    // Resume during the tap, before any asynchronous network request.
    try {
      if (!ctx || ctx.state === 'closed') ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume().catch(()=>{});
    } catch {}
    const rate = () => Number(document.getElementById('speed').value) || 1;
    const ended = () => { if (serial === here) stop(); };
    const fail = message => { if (serial === here) {stop(); status.textContent=message;} };
    const play = data => {
      if (serial !== here) return;
      if (!data?.[key]) return fail('该录音片段不存在。');
      const bytes = Uint8Array.from(atob(data[key]),x=>x.charCodeAt(0));
      button.textContent='■ 停止';
      status.textContent='正在启动录音…';
      let switched=false;
      const playing = () => {
        if (serial !== here || switched) return;
        clearTimeout(item.timer);
        status.textContent='正在播放录制音频';
      };
      const backup = async () => {
        if (serial !== here || switched) return;
        switched=true;
        clearTimeout(item.timer);
        item.media?.pause();
        const retry='录音未能启动，请再点一次，或切换到设备朗读。';
        if (!ctx || ctx.state !== 'running') return fail(retry);
        try {
          const buffer=await ctx.decodeAudioData(bytes.buffer.slice(0));
          if (serial !== here) return;
          if (ctx.state !== 'running') return fail(retry);
          const node=item.node=ctx.createBufferSource();
          node.buffer=buffer;
          node.playbackRate.value=rate();
          node.connect(ctx.destination);
          node.onended=ended;
          node.start();
          status.textContent='正在播放录制音频（兼容播放）';
        } catch { item.node=null; fail(retry); }
      };
      try {
        item.url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
        const media=item.media=new Audio(item.url);
        media.playbackRate=rate();
        media.addEventListener('playing',playing);
        media.addEventListener('ended',()=>{if(!switched) ended();});
        media.addEventListener('error',backup,{once:true});
        item.timer=setTimeout(backup,4000);
        media.play().then(()=>{if(switched || serial!==here) media.pause(); else playing();},backup);
      } catch {backup();}
    };
    button.textContent='正在载入…';
    status.textContent='正在加载录音，请稍候。';
    if (pack(id)) {
      try {play(pack(id));} catch {fail('录音读取失败，请刷新重试。');}
    } else preload(id).then(play).catch(()=>fail('录音加载失败，请检查网络后重试。'));
  }
  function setRate(rate) {
    if(active?.media) active.media.playbackRate=rate;
    if(active?.node) active.node.playbackRate.value=rate;
  }
  window.EnglishAudio = {preload, activate, stop, setRate, covers:eligible};
})();
