/* Mobile MP3 playback; the desktop speech engine remains unchanged. */
(() => {
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!mobile) return;
  let bank = null, base = null, player = null, active = false;
  const nativeSpeak = speakBeaver, nativeStop = stopBeaver, nativeStart = startWelcome;
  const nativePicker = refreshVoicePicker;
  function paths(text) {
    const entries = bank?.clips?.[lang];
    if (!entries || !base) return [];
    const own = t => Object.prototype.hasOwnProperty.call(entries, t);
    const parts = own(text) ? [text] : text.split('\n\n');
    const result = parts.map(t => own(t) ? entries[t] : null);
    if (!result.length || !result.every(p => typeof p === 'string' &&
      new RegExp('^audio/' + lang + '/[a-f0-9]{24}\\.mp3$').test(p))) return [];
    return result.map(p => new URL(p, base).href);
  }
  function status(message) {
    const el = $('voiceStatus');
    if (el) el.textContent = message;
  }
  function stopAudio() {
    active = false;
    if (!player) return;
    player.onplaying = player.onended = player.onerror = null;
    try { player.pause(); player.removeAttribute('src'); player.load(); } catch (_) {}
  }
  stopBeaver = function () { stopAudio(); return nativeStop(); };
  refreshVoicePicker = function () {
    nativePicker();
    if (!bank) return;
    const sel = $('beaverVoicePicker');
    if (sel) {
      sel.replaceChildren();
      const opt = E('option', bt('BioBenny – magyar hang','BioBenny – English voice','BioBenny – deutsche Stimme'));
      opt.value = ''; sel.append(opt); sel.disabled = true;
    }
    const info = $('beaverVoiceInfo');
    if (info) info.textContent = bt('A telefonon Benny előre elkészített hangját használjuk.','This phone uses Benny’s recorded voice.','Dieses Gerät verwendet Bennys vorbereitete Stimme.');
    const hint = $('beaverMaleHint'); if (hint) hint.hidden = true;
  };
  function play(clips, text, row, welcome) {
    if (!welcome) { welcomePending = false; welcomePrompt(false); }
    stopBeaver();
    const generation = voiceGeneration;
    active = true;
    if (!player) { player = new Audio(); player.preload = 'auto'; player.setAttribute('playsinline',''); }
    let i = 0, started = false, tick = 0;
    function valid() { return active && generation === voiceGeneration; }
    function fail(error) {
      if (!valid()) return;
      stopBeaver();
      if (welcome) { welcomePending = true; welcomeFailed(); }
      status(bt('A hang nem indult el. Koppints Benny bemutatkozására vagy a válasz Felolvasás gombjára.','Audio did not start. Tap Benny’s introduction or Read aloud.','Die Wiedergabe startete nicht. Tippe auf die Begrüßung oder Vorlesen.') +
        (error?.name === 'NotAllowedError' ? ' ' + bt('A böngésző érintést kér.','Your browser requires a tap.','Der Browser benötigt eine Berührung.') : ''));
    }
    function next() {
      if (!valid()) return;
      clearTimeout(speechWatch);
      speechWatch = setTimeout(() => fail(new Error('Audio load timeout')), 15000);
      player.src = clips[i];
      try { player.play()?.catch(fail); } catch (e) { fail(e); }
    }
    player.onplaying = () => {
      if (!valid()) return;
      clearTimeout(speechWatch);
      speechWatch = setTimeout(() => fail(new Error('Playback timeout')), Math.max(60000,text.length*250+30000));
      if (started) return;
      started = true;
      if (welcome) { welcomePending = false; welcomePrompt(false); }
      activeRow = row; if (row) row.classList.add('speaking');
      stageState('talking');
      status(bt('Benny beszél…','Benny is speaking…','Benny spricht…'));
      const frame = () => {
        if (!valid()) return;
        tick++; const open = lipEnabled && tick%4!==0 && tick%4!==3;
        if (row) row.querySelector('img').src = open ? beaverOpen : beaverClosed;
        stageFrame(open);
      };
      frame(); speechTimer = setInterval(frame,160);
    };
    player.onended = () => { if (valid()) { if (++i < clips.length) next(); else stopBeaver(); } };
    player.onerror = () => fail(new Error('Audio unavailable'));
    next();
  }
  speakBeaver = function (text,row,welcome=false) {
    const clips = paths(text);
    if (clips.length) return play(clips,text,row,welcome);
    return nativeSpeak(text,row,welcome);
  };
  startWelcome = function (gesture=false) {
    if (!paths(welcomeText()).length) return nativeStart(gesture);
    if (!autoVoice || !welcomePending || tab !== 'Ask' || document.hidden) return false;
    if (!gesture && (autoWelcomeAttempted || active)) return false;
    if (gesture && welcomeGestureStarted && active) return false;
    autoWelcomeAttempted = true;
    if (gesture) welcomeGestureStarted = true;
    speakBeaver(welcomeText(),null,true); return true;
  };
  async function load() {
    for (const root of [new URL('./',location.href).href, 'https://raw.githubusercontent.com/DObeR-womAnn/BioBeaver/main/']) {
      try {
        const res = await fetch(new URL('audio/manifest.json',root),{cache:'no-cache'});
        if (!res.ok) continue;
        const obj = await res.json();
        if (obj.schema !== 1 || !['HU','EN','DE'].every(l => Object.keys(obj.clips?.[l]||{}).length)) continue;
        bank = obj; base = root;
        refreshVoicePicker();
        if (autoVoice && welcomePending && tab === 'Ask') {
          stopBeaver(); autoWelcomeAttempted = false; welcomeGestureStarted = false;
          startWelcome();
        }
        return;
      } catch (_) {}
    }
  }
  load();
})();
