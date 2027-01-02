// The SoundCloud widget supplies timing only. Optional owner-supplied
// envelopes in bass.json are keyed by the decimal SoundCloud track ID.
(() => {
  const byId = id => document.getElementById(id);
  const frame = byId('mood-player'), mode = byId('mood-mode');
  const play = document.querySelector('.mood-launch');
  const display = document.querySelector('.mood-display');
  const label = display.querySelector('.mood-display-bottom');
  const prev = byId('prev'), next = byId('next');
  const state = window.mMood = {
    playing:false, trackId:null, positionMs:0, durationMs:0, revision:0,
    mode:'Simulated beat · Tap to match', bass:0, onset:0, energy:0, sample
  };
  let widget, ready=false, busy=false, timer, title='', index=-1, count=0;
  let manifest={}, envelope=null, stamp=0, generation=0, stalled=false;
  const clamp = x => Math.max(0,Math.min(1,x));

  function selectEnvelope() {
    const e = manifest?.[state.trackId];
    const interval = e?.sampleIntervalMs;
    const valid = a => Array.isArray(a) && a.every(Number.isFinite);
    envelope = state.trackId && e && String(e.trackId) === state.trackId &&
      Number.isFinite(e.durationMs) && e.durationMs > 0 && state.durationMs > 0 &&
      Math.abs(e.durationMs-state.durationMs) <= Math.min(500,state.durationMs*.005) &&
      Number.isFinite(interval) && interval >= 1 && interval <= 250 &&
      valid(e.bass) && e.bass.length >= 2 && Math.abs(e.bass.length*interval-e.durationMs)<=interval &&
      (e.onset === undefined || (valid(e.onset) && e.onset.length===e.bass.length)) ? e : null;
    if (tempoTrack !== state.trackId) {
      tempoTrack=state.trackId;
      tapped=false;
      taps=[];
      period=1000/1.85;
      anchor=0;
    }
    state.mode = envelope ? 'Bass sync' : 'Simulated beat · Tap to match';
    mode.textContent = !envelope && tapped ? tempoLabel() : state.mode;
    state.revision++;
  }
  fetch('bass.json').then(r => r.ok ? r.json() : {}).then(data => {
    manifest=data;
    selectEnvelope();
  }).catch(() => {}); // No manifest means autonomous motion.

  // Anchor manual tempo to playback time so it survives pauses and seeks.
  let tapped=false, taps=[], period=1000/1.85, anchor=0, tempoTrack;
  const tempoLabel=()=> "Tapped tempo · "+Math.round(60000/period)+" BPM";
  state.tap = () => {
    if (envelope || !state.playing || stalled) return;
    const now=performance.now();
    const gap=now-taps[taps.length-1];
    if (gap<240) return;
    if (gap>1300) taps=[];
    taps.push(now);
    if (taps.length>5) taps.shift();
    if (taps.length<2) return;
    period=(now-taps[0])/(taps.length-1);
    anchor=state.positionMs+Math.max(0,now-stamp);
    tapped=true;
    mode.textContent=tempoLabel();
  };

  function sample(now) {
    const elapsed = Math.max(0,now-stamp);
    const buffering = state.playing && elapsed > 900;
    if (buffering !== stalled) { stalled=buffering; state.revision++; }
    const driving = state.playing && !buffering;
    state.bass=state.onset=0;
    if (driving && envelope) {
      const x = Math.min(envelope.bass.length-1,(state.positionMs+elapsed)/envelope.sampleIntervalMs);
      const i = Math.floor(x);
      const value = a => clamp(a[i]+((a[i+1] ?? a[i])-a[i])*(x-i));
      state.bass=value(envelope.bass);
      state.onset=envelope.onset ? value(envelope.onset) : 0;
    }
    // This pulse is separate from measured bass and onset data.
    state.pulse=0;
    if (driving && !envelope) {
      const phase=((state.positionMs+elapsed-anchor)%period+period)%period;
      state.pulse=Math.exp(-phase/80);
    }
    state.energy = driving ? (envelope ? state.bass**1.5 : .57) : 0;
    return state;
  }

  function render() {
    play.firstElementChild.textContent = state.playing ? 'Ⅱ' : busy ? '…' : '▶';
    play.setAttribute('aria-label',state.playing ? 'Pause mMood' : 'Play mMood');
    prev.disabled = busy || index <= 0;
    next.disabled = busy || index < 0 || index >= count-1;
    const action = frame.inert ? 'Show playlist' : 'Hide playlist';
    label.textContent = title || action;
    display.title = title ? title+' · '+action : action;
    display.setAttribute('aria-label', display.title);
  }
  function expand(open) {
    frame.inert=!open;
    frame.style.visibility=open?'visible':'hidden';
    frame.style.position=open?'static':'absolute';
    display.setAttribute('aria-expanded',String(open));
    render();
  }
  display.onclick=()=>expand(frame.inert);
  // A hidden SoundCloud frame can take focus after a transport command.
  function restoreFocus() {
    if (frame.inert && document.activeElement === frame) play.focus({preventScroll:true});
  }
  window.addEventListener("blur", () => setTimeout(restoreFocus, 0));
  function settle(playing) {
    restoreFocus();
    clearTimeout(timer);
    busy=false;
    state.playing=playing;
    taps=[];
    state.revision++;
    stamp=performance.now();
    state.bass=state.onset=state.energy=0;
    render();
  }
  function fallback() {
    settle(false);
    expand(true);
    label.textContent='Use SoundCloud controls above';
  }
  function position(ms,seek=false) {
    if (!Number.isFinite(ms) || ms<0) return;
    const now=performance.now();
    if (seek || Math.abs(ms-state.positionMs-(now-stamp))>500) state.revision++;
    state.positionMs=ms;
    stamp=now;
  }
  function refresh() {
    const token=++generation;
    widget.getCurrentSoundIndex(i=>{
      if(token!==generation)return;
      index=Number.isInteger(i)?i:-1;
      render();
    });
    widget.getCurrentSound(sound=>{
      if(token!==generation || !sound)return;
      const id=String(sound.id ?? '');
      title=sound.title || '';
      if(id!==state.trackId || state.durationMs!==sound.duration) {
        state.trackId=id;
        state.durationMs=sound.duration || 0;
        state.positionMs=0;
        selectEnvelope();
      }
      render();
      widget.getDuration(ms=>{
        if(token===generation && ms>0 && ms!==state.durationMs){
          state.durationMs=ms;
          selectEnvelope();
        }
      });
      widget.getPosition(ms=>{ if(token===generation)position(ms,true); });
    });
  }
  function command(method) {
    if(busy)return;
    busy=true;
    render();
    timer=setTimeout(()=>{
      if (!ready) return fallback();
      widget.isPaused(paused=>{
        if (!busy) return;
        if (paused) fallback();
        else { settle(state.playing); refresh(); expand(true); }
      });
    },6500);
    if(ready) widget[method]();
  }
  play.onclick=()=>command(state.playing?'pause':'play');
  prev.onclick=()=>command('prev');
  next.onclick=()=>command('next');
  render();
  const script=document.createElement('script');
  script.src='https://w.soundcloud.com/player/api.js';
  script.onerror=()=>{play.onclick=()=>expand(true);};
  script.onload=()=>{
    widget=SC.Widget(frame);
    const events=SC.Widget.Events;
    widget.bind(events.READY,()=>{
      ready=true;
      widget.getSounds(sounds=>{count=sounds?.length || 0;render();});
      refresh();
      if(busy) widget.play();
    });
    widget.bind(events.PLAY,()=>{settle(true);refresh();});
    widget.bind(events.PAUSE,()=>{settle(false);refresh();});
    widget.bind(events.FINISH,()=>{settle(false);refresh();});
    widget.bind(events.PLAY_PROGRESS,e=>position(e.currentPosition));
    widget.bind(events.SEEK,e=>position(e.currentPosition,true));
    widget.bind(events.ERROR,()=>{generation++; if(busy || state.playing)fallback();});
  };
  document.head.appendChild(script);
})();
