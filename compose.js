/* 작곡하기: 피아노 연주를 녹음하면 음을 알아듣고 악보로 만들어 줍니다.
   음 인식은 Spotify Basic Pitch(Apache-2.0, 기기 안에서 실행), 악보 그리기는 abcjs(MIT)를 씁니다.
   녹음은 인터넷으로 보내지 않고 이 기기 안에서만 처리합니다. */
(() => {
const {ls, $, DB, uid, toast, loadLib, makeThumb, loadScript, metro} = window.SP;
const C = {bpm: ls.get('cbpm', 80), ts: ls.get('cts', 4), count: ls.get('ccount', true), sub: 2, hands: 'auto',
  live: null, stream: null, t0: null, notes: null, audio: null, abc: '', events: null, playing: null, model: null, auto: false};
const NS = [['C',''],['C','^'],['D',''],['D','^'],['E',''],['F',''],['F','^'],['G',''],['G','^'],['A',''],['A','^'],['B','']];
const NF = [['C',''],['D','_'],['D',''],['E','_'],['E',''],['F',''],['G','_'],['G',''],['A','_'],['A',''],['B','_'],['B','']];
const KEYS = {C: {sig: {}, fl: false}, G: {sig: {F: '^'}, fl: false}, D: {sig: {F: '^', C: '^'}, fl: false}, F: {sig: {B: '_'}, fl: true}};

/* ---------- screen ---------- */
const css = `
#comp{position:fixed;inset:0;z-index:30;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;overflow:hidden}
#comp .cbar{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 8px) 12px 8px;background:#2c2b36;color:#fff}
#comp .cbar h2{flex:1;font-size:20px}#comp .cbar button{color:#fff;padding:0 10px}
#comp .cbody{flex:1;overflow:auto;padding:18px max(16px,env(safe-area-inset-left)) calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:16px}
#comp .card{background:var(--card);border-radius:18px;padding:16px;width:min(720px,100%)}
#comp .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0}
#comp .row>b{min-width:92px}
#comp .seg{display:flex;gap:6px}#comp .seg button{background:var(--bg);border:1px solid var(--line);padding:0 14px;min-height:42px;border-radius:12px;font-weight:600}
#comp .seg button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:#fff}
#comp .num{font-size:24px;font-weight:800;min-width:52px;text-align:center;font-variant-numeric:tabular-nums}
#comp .rnd{width:46px;height:46px;border-radius:50%;background:var(--bg);border:1px solid var(--line);font-size:22px;font-weight:700}
#cRec{width:132px;height:132px;border-radius:50%;background:var(--acc);color:#fff;font-size:20px;font-weight:800;box-shadow:0 8px 24px rgba(226,69,107,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
#cRec.on{background:#2c2b36;box-shadow:0 0 0 0 rgba(226,69,107,.6);animation:cpulse 1.4s infinite}
@keyframes cpulse{70%{box-shadow:0 0 0 22px rgba(226,69,107,0)}100%{box-shadow:0 0 0 0 rgba(226,69,107,0)}}
#cRec svg{width:40px;height:40px}
#comp .big{font-size:34px;font-weight:800;font-variant-numeric:tabular-nums}
#comp .meter{width:min(360px,80%);height:10px;border-radius:6px;background:var(--line);overflow:hidden}#comp .meter i{display:block;height:100%;width:0;background:#3bb273;transition:width .08s}
#comp .beat{display:flex;gap:10px;justify-content:center;min-height:26px}#comp .beat i{width:22px;height:22px;border-radius:50%;background:var(--line);transition:background .06s}#comp .beat i.on{background:var(--acc)}#comp .beat i.on.a{background:#2f80ed}
#comp .ctabs{display:flex;gap:6px;padding:10px 12px;background:var(--card);justify-content:center;flex-wrap:wrap}
#comp .ctabs button{min-height:42px;padding:0 18px;border-radius:999px;font-weight:700;background:transparent}
#comp .ctabs button[aria-selected=true]{background:#2c2b36;color:#fff}
#cList{width:min(980px,100%)}
#cGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}
.cf{position:relative;background:var(--card);border-radius:16px;overflow:hidden;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;cursor:pointer;transition:transform .15s}
.cf.press{transform:scale(.96)}
.cf .th{aspect-ratio:16/9;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}.cf .th img{width:100%;height:100%;object-fit:cover;object-position:top;pointer-events:none}
.cf .mt{padding:10px 12px}.cf .mt b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:30px}.cf .mt span{font-size:13px;color:var(--sub)}
.cf .star{position:absolute;right:6px;bottom:8px;width:40px;height:40px;font-size:24px;line-height:1;background:none;color:#f2b01e}
#cEmpty{text-align:center;color:var(--sub);padding:40px 10px}
#cSheet .dlg button.wide{display:block;width:100%;min-height:52px;margin:8px 0;border-radius:14px;font-size:17px;font-weight:700}
#cFav{min-height:48px;padding:0 18px;border-radius:14px}
#comp .center{display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}
#comp .hint{color:var(--sub);font-size:15px}
#cScore{background:#fff;color:#000;border-radius:14px;padding:8px;width:min(980px,100%);overflow-x:auto}
#cScore svg{max-width:100%;height:auto}
#comp .acts2{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#comp .acts2 button{min-height:48px;padding:0 18px;border-radius:14px}
#comp input[type=text]{width:100%;height:48px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:0 14px;font-size:17px}
#cProg{width:min(360px,80%);height:12px;border-radius:6px;background:var(--line);overflow:hidden}#cProg i{display:block;height:100%;width:0;background:var(--acc);transition:width .2s}
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
const mic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
document.body.insertAdjacentHTML('beforeend', `
<div id="comp" hidden>
  <div class="cbar"><button id="cBack" aria-label="서재로"><svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>작곡하기</h2></div>
  <div class="ctabs" role="tablist"><button data-tab="new" aria-selected="true">새로 만들기</button><button data-tab="all">작곡 파일</button><button data-tab="fav">★ 나의 작품</button></div>
  <div class="cbody">
    <div id="cList" hidden><p class="hint" id="cListH" style="text-align:center;margin-bottom:12px"></p><div id="cGrid"></div><div id="cEmpty" hidden></div></div>
    <div id="cStep1" class="center" style="width:100%;align-items:center">
      <p class="hint" style="font-size:17px;color:var(--ink)">피아노를 치고 <b>멈춤</b>을 누르면 악보로 만들어 줘요.</p>
      <div class="card">
        <div class="row"><b>빠르기</b><button class="rnd" id="cBm">−</button><span class="num" id="cBpm"></span><button class="rnd" id="cBp">+</button><span class="hint" id="cBpmN"></span></div>
        <div class="row"><b>박자</b><div class="seg" id="cTs"><button data-ts="2">2/4</button><button data-ts="3">3/4</button><button data-ts="4">4/4</button></div></div>
        <div class="row"><b>시작 신호</b><label class="chk" style="margin:0"><input type="checkbox" id="cCount"> 치기 전에 한 마디 '똑딱' 소리 듣기</label></div>
      </div>
      <button id="cRec">${mic}<span>녹음</span></button>
      <div class="big" id="cTime">0:00</div>
      <div class="beat" id="cBeat"></div>
      <div class="meter"><i id="cLvl"></i></div>
      <p class="hint" id="cMsg">아이패드를 피아노 가까이 두세요. 녹음은 이 기기 안에서만 써요.</p>
      <label class="btn" style="display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:12px;cursor:pointer">녹음 파일 불러오기<input type="file" id="cFile" accept="audio/*,video/*" hidden></label>
    </div>
    <div id="cStep2" class="center" hidden style="margin-top:12vh">
      <div class="big" style="font-size:26px">음을 듣고 있어요…</div><div id="cProg"><i></i></div><p class="hint" id="cProgT">처음에는 준비하느라 조금 걸려요.</p>
    </div>
    <div id="cStep3" hidden style="width:100%;display:flex;flex-direction:column;align-items:center;gap:14px">
      <div class="card"><label for="cTitle" style="font-weight:700">악보 이름</label><input type="text" id="cTitle" autocomplete="off"></div>
      <div id="cScore"></div>
      <p class="hint" id="cInfo"></p>
      <div class="acts2"><button class="btn" id="cPlayRec">▶ 녹음 듣기</button><button class="btn" id="cPlayNotes">▶ 악보 소리 듣기</button></div>
      <div class="card">
        <div class="row"><b>빠르기</b><button class="rnd" id="cQm">−</button><span class="num" id="cQbpm"></span><button class="rnd" id="cQp">+</button><span class="hint">악보가 이상하면 빠르기를 바꿔 보세요</span></div>
        <div class="row"><b>박자</b><div class="seg" id="cTs2"><button data-ts="2">2/4</button><button data-ts="3">3/4</button><button data-ts="4">4/4</button></div></div>
        <div class="row"><b>짧은 음표</b><div class="seg" id="cSub"><button data-sub="2">8분음표까지</button><button data-sub="4">16분음표까지</button></div></div>
        <div class="row"><b>손</b><div class="seg" id="cHands"><button data-h="auto">알아서</button><button data-h="one">한 줄(높은음자리표)</button><button data-h="two">두 줄(양손)</button></div></div>
      </div>
      <div class="acts2"><button class="btn" id="cFav">☆ 나의 작품에 넣기</button><button class="btn" id="cShare">공유하기</button><button class="btn" id="cAgain">새로 녹음</button><button class="pri" id="cSave">서재에 저장</button></div>
      <p class="hint">만든 악보와 녹음은 '작곡 파일'에 저절로 저장돼요.</p>
    </div>
  </div>
</div>
<div class="veil" id="cSheet" hidden><div class="dlg"><h2 id="cSheetH"></h2><p class="hint" id="cSheetP" style="margin-bottom:6px"></p>
  <button class="wide pri" id="cShAll">공유하기 (악보 + 녹음)</button><button class="wide btn" id="cShScore">악보 그림만 공유 (인스타그램 등)</button><button class="wide btn" id="cShAudio">녹음만 공유</button>
  <button class="wide btn" id="cShFav"></button><button class="wide btn" id="cShRen">이름 바꾸기</button><button class="wide btn" id="cShDel" style="color:var(--acc)">지우기</button><button class="wide btn" id="cShNo">닫기</button></div></div>`);

const bpmName = b => metro.names.find(n => b < n[0])[1];
function paintSet() {
  $('cBpm').textContent = C.bpm; $('cBpmN').textContent = bpmName(C.bpm); $('cCount').checked = C.count;
  for (const id of ['cTs', 'cTs2']) $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ts === C.ts));
  $('cSub').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sub === C.sub));
  $('cHands').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === C.hands));
  $('cQbpm').textContent = C.qbpm || C.bpm;
  $('cBeat').innerHTML = Array.from({length: C.ts}, (_, i) => `<i class="${i ? '' : 'a'}"></i>`).join('');
}
const setBpm = b => { C.bpm = Math.max(40, Math.min(200, b)); ls.set('cbpm', C.bpm); paintSet(); };
$('cBm').onclick = () => setBpm(C.bpm - 5); $('cBp').onclick = () => setBpm(C.bpm + 5);
$('cTs').onclick = e => { const b = e.target.closest('[data-ts]'); if (b) { C.ts = +b.dataset.ts; ls.set('cts', C.ts); paintSet(); } };
$('cCount').onchange = () => { C.count = $('cCount').checked; ls.set('ccount', C.count); };
function step(n) { for (const k of [1, 2, 3]) $('cStep' + k).hidden = k !== n; $('cList').hidden = true; tabSel(n === 3 && C.cur ? null : 'new'); }
function tabSel(t) { document.querySelectorAll('#comp .ctabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t)); }
document.querySelector('#comp .ctabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; stopPlay();
  if (b.dataset.tab === 'new') { if (C.live) return; C.cur = null; step(1); paintSet(); $('cTime').textContent = '0:00'; }
  else { if (C.live) endLive(); showList(b.dataset.tab); } };

window.openCompose = () => {
  $('comp').hidden = false; document.body.style.overflow = 'hidden'; step(1); paintSet();
  $('cTime').textContent = '0:00'; $('cMsg').textContent = '아이패드를 피아노 가까이 두세요. 녹음은 이 기기 안에서만 써요.';
  location.hash = 'compose'; loadTools().catch(() => {});
};
function closeCompose() {
  if ($('comp').hidden) return; stopAll(); $('comp').hidden = true; document.body.style.overflow = '';
  if (location.hash === '#compose') history.back();
}
$('cBack').onclick = closeCompose;
addEventListener('hashchange', () => { if (location.hash !== '#compose' && !$('comp').hidden) { stopAll(); $('comp').hidden = true; document.body.style.overflow = ''; } });
function stopAll() {
  stopPlay(); endLive();
  $('cRec').classList.remove('on'); $('cRec').querySelector('span').textContent = '녹음';
}

/* ---------- recording ---------- */
let actx = null;
const ac = () => actx ||= new (window.AudioContext || window.webkitAudioContext)();
function click(t, accent) {
  const a = ac(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = accent ? 1760 : 1175;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.08);
}
/* Record raw sound straight from the microphone through Web Audio.
   (iPad Safari's MediaRecorder can save silence when the same mic also feeds a level meter
   or when a sound plays during recording, so we keep the samples ourselves.) */
$('cRec').onclick = async () => {
  if (C.live) { finishRec(); return; }
  const a = ac(); try { await a.resume(); } catch {}
  try {
    C.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1}});
  } catch (e) { $('cMsg').textContent = '마이크를 쓸 수 없어요. 설정 → Safari(또는 이 앱) → 마이크를 허용해 주세요.'; return; }
  try { await a.resume(); } catch {}
  const src = a.createMediaStreamSource(C.stream), proc = a.createScriptProcessor(4096, 1, 1), mute = a.createGain(); mute.gain.value = 0;
  const L = C.live = {src, proc, mute, bufs: [], first: null, peak: 0, rate: a.sampleRate};
  proc.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); if (L.first == null) L.first = e.playbackTime ?? a.currentTime;
    L.bufs.push(new Float32Array(d)); let m = 0; for (let k = 0; k < d.length; k += 4) m = Math.max(m, Math.abs(d[k])); L.lvl = m; if (m > L.peak) L.peak = m; };
  src.connect(proc); proc.connect(mute); mute.connect(a.destination);
  const beatDur = 60 / C.bpm; const recStart = a.currentTime, startAt = recStart + 0.25; L.startAt = startAt;
  L.countEnd = C.count ? startAt + C.ts * beatDur : null;
  if (C.count) for (let i = 0; i < C.ts; i++) click(startAt + i * beatDur, i === 0);
  $('cRec').classList.add('on'); $('cRec').querySelector('span').textContent = '멈춤';
  $('cMsg').textContent = C.count ? '똑딱 소리 한 마디를 듣고 바로 시작하세요.' : '이제 치세요. 다 치면 멈춤을 누르세요.';
  const dots = [...$('cBeat').querySelectorAll('i')]; $('cMsg').dataset.go = '';
  const loop = () => {
    $('cLvl').style.width = Math.min(100, (L.lvl || 0) * 140) + '%';
    const t = a.currentTime - startAt; if (t >= 0) { const b = Math.floor(t / beatDur), ph = t / beatDur - b;
      dots.forEach((d, i) => d.classList.toggle('on', i === b % C.ts && ph < 0.35)); }
    if (C.count && t >= C.ts * beatDur && $('cMsg').dataset.go !== '1') { $('cMsg').dataset.go = '1'; $('cMsg').textContent = '지금 치세요! 다 치면 멈춤을 누르세요.'; }
    if (a.currentTime - recStart > 2.5 && L.first == null) $('cMsg').textContent = '마이크 소리가 들어오지 않아요. 멈춤을 누르고 다시 해 보세요.';
    $('cTime').textContent = fmt(Math.max(0, a.currentTime - recStart));
    C.raf = requestAnimationFrame(loop);
  };
  loop();
};
function endLive() {
  const L = C.live; if (!L) return null; C.live = null; cancelAnimationFrame(C.raf);
  try { L.src.disconnect(); L.proc.disconnect(); L.mute.disconnect(); } catch {} L.proc.onaudioprocess = null;
  C.stream?.getTracks().forEach(t => t.stop()); C.stream = null;
  $('cRec').classList.remove('on'); $('cRec').querySelector('span').textContent = '녹음'; $('cBeat').querySelectorAll('i').forEach(i => i.classList.remove('on')); $('cLvl').style.width = '0';
  return L;
}
function finishRec() {
  const L = endLive(); if (!L) return;
  const n = L.bufs.reduce((s, b) => s + b.length, 0), pcm = new Float32Array(n); let o = 0; for (const b of L.bufs) { pcm.set(b, o); o += b.length; }
  const t0 = L.countEnd != null && L.first != null ? L.countEnd - L.first : null;
  handlePcm(pcm, L.rate, t0, wavBlob(pcm, L.rate), `녹음 최대 크기 ${L.peak.toFixed(3)}, ${L.rate}Hz, ${(n / L.rate).toFixed(1)}초`);
}
function wavBlob(pcm, rate) {
  const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  return new Blob([b], {type: 'audio/wav'});
}
// plain-JS resampling to 22050 Hz (low-pass, then interpolate) so we don't depend on OfflineAudioContext
function to22k(x, rate) {
  if (rate === 22050) return x;
  const r = rate / 22050, fc = 0.45 / r, N = 16, h = []; let hs = 0;
  for (let k = -N; k <= N; k++) { const sinc = k === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * k) / (Math.PI * k), win = 0.54 + 0.46 * Math.cos(Math.PI * k / N); h.push(sinc * win); hs += sinc * win; }
  for (let k = 0; k < h.length; k++) h[k] /= hs;
  const out = new Float32Array(Math.floor(x.length / r));
  for (let i = 0; i < out.length; i++) { const c = Math.round(i * r); let s = 0; for (let k = -N; k <= N; k++) { const j = c + k; if (j >= 0 && j < x.length) s += x[j] * h[k + N]; } out[i] = s; }
  return out;
}
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
$('cFile').onchange = () => { const f = $('cFile').files[0]; $('cFile').value = ''; if (f) handleAudio(f, null); };

/* ---------- recognising notes ---------- */
function loadTools() {
  return C.tools ||= (async () => {
    await loadScript('lib/bp.min.js'); await loadScript('lib/abcjs-basic-min.js');
    try { await BP.tf.setBackend('webgl'); } catch { await BP.tf.setBackend('cpu'); }
    await BP.tf.ready(); C.model = new BP.BasicPitch('lib/bp-model/model.json');
  })().catch(e => { C.tools = null; throw e; });
}
async function handleAudio(blob, t0) {
  step(2); $('cProg').firstElementChild.style.width = '3%'; $('cProgT').textContent = '녹음 파일 읽는 중…';
  try { const raw = await ac().decodeAudioData(await blob.arrayBuffer()); const ch = raw.numberOfChannels, n = raw.length, pcm = new Float32Array(n);
    for (let c = 0; c < ch; c++) { const d = raw.getChannelData(c); for (let i = 0; i < n; i++) pcm[i] += d[i] / ch; }
    handlePcm(pcm, raw.sampleRate, t0, blob, `파일 ${raw.sampleRate}Hz, ${raw.duration.toFixed(1)}초`);
  } catch (e) { step(1); $('cMsg').textContent = '이 녹음 파일은 읽지 못했어요. (' + (e && e.message || e) + ')'; }
}
async function handlePcm(pcm, rate, t0, blob, diag) {
  step(2); const bar = $('cProg').firstElementChild; bar.style.width = '3%'; $('cProgT').textContent = '처음에는 준비하느라 조금 걸려요.';
  try {
    C.audio = blob; const dur = pcm.length / rate;
    if (dur < 1) throw new Error('녹음이 너무 짧아요');
    if (dur > 300) throw new Error('5분보다 긴 녹음은 아직 못 해요');
    let peak = 0; for (let i = 0; i < pcm.length; i += 3) peak = Math.max(peak, Math.abs(pcm[i]));
    if (peak < 0.002) throw new Error('마이크에 소리가 들어오지 않았어요 (' + diag + '). 마이크 허용을 확인하고, 아이패드를 피아노 가까이 두세요');
    await loadTools(); bar.style.width = '8%';
    const mono = to22k(pcm, rate); if (blob.type === 'audio/wav') C.audio = wavBlob(mono, 22050);
    // make it loud enough for the recogniser, ignoring single clicks
    const a = []; for (let i = 0; i < mono.length; i += 11) a.push(Math.abs(mono[i])); a.sort((x, y) => x - y); const ref = Math.max(a[Math.floor(a.length * 0.995)] || 0, peak * 0.3, 1e-4);
    const k = Math.min(200, 0.6 / ref); for (let i = 0; i < mono.length; i++) mono[i] = Math.max(-1, Math.min(1, mono[i] * k));
    const fr = [], on = [], co = [];
    await C.model.evaluateModel(mono, (f, o, c) => { fr.push(...f); on.push(...o); co.push(...c); }, p => { bar.style.width = (8 + p * 88) + '%'; $('cProgT').textContent = Math.round(p * 100) + '%'; });
    const ev = BP.noteFramesToTime(BP.addPitchBendsToNoteEvents(co, BP.outputToNotesPoly(fr, on, 0.5, 0.3, 11, true, null, null, true, 11)));
    C.notes = cleanNotes(ev); C.t0 = t0;
    if (!C.notes.length) throw new Error('음을 찾지 못했어요. 조금 더 크게 쳐 보세요');
    C.qbpm = t0 == null ? guessBpm(C.notes, C.bpm) : C.bpm; C.hands = 'auto';
    $('cTitle').value = `서하의 곡 ${new Date().toLocaleDateString('ko-KR', {month: 'long', day: 'numeric'})}`;
    C.cur = {id: uid(), created: Date.now(), dur: Math.round(dur), fav: false, mime: C.audio.type || 'audio/mp4'};
    await DB.put('caudio', await C.audio.arrayBuffer(), C.cur.id);
    bar.style.width = '100%'; step(3); build(); tabSel(null);
  } catch (e) {
    step(1); $('cMsg').textContent = '악보로 만들지 못했어요: ' + (e && e.message || e);
  }
}
function cleanNotes(ev) {
  let ns = ev.filter(n => n.pitchMidi >= 28 && n.pitchMidi <= 100 && n.durationSeconds >= 0.07)
    .map(n => ({t: n.startTimeSeconds, d: n.durationSeconds, p: n.pitchMidi, a: n.amplitude}));
  if (!ns.length) return ns;
  const amax = Math.max(...ns.map(n => n.a)); ns = ns.filter(n => n.a >= amax * 0.45 && !(n.a < amax * 0.55 && n.d < 0.3));
  // drop overtones: a quieter note an octave or a twelfth above a note that starts together
  ns = ns.filter(n => !ns.some(m => m !== n && Math.abs(m.t - n.t) < 0.06 && [12, 19, 24].includes(n.p - m.p) && m.a > n.a * 1.6));
  // same pitch re-detected right away → merge
  ns.sort((x, y) => x.t - y.t); const out = [];
  for (const n of ns) { const prev = out.findLast(m => m.p === n.p); if (prev && n.t - prev.t < 0.09) { prev.d = Math.max(prev.d, n.t + n.d - prev.t); continue; }
    if (prev && Math.abs(n.t - prev.t - prev.d) < 0.15 && n.a < prev.a * 0.8) continue; out.push(n); }
  // the last ringing note often gets heard again as it fades; drop short echoes at the very end
  while (out.length > 1) { const z = out[out.length - 1], pv = out.slice(0, -1).findLast(m => m.p === z.p);
    if (z.d < 0.45 && pv && z.t - (pv.t + pv.d) < 1.5) out.pop(); else break; }
  return out;
}
function onsetsOf(ns) { const os = []; for (const n of ns) { const l = os[os.length - 1]; if (l != null && n.t - l < 0.05) continue; os.push(n.t); } return os; }
function guessBpm(ns, fallback) {
  const os = onsetsOf(ns), io = []; for (let i = 1; i < os.length; i++) { const d = os[i] - os[i - 1]; if (d > 0.12 && d < 2.5) io.push(d); }
  if (io.length < 3) return fallback;
  let best = fallback, bs = -1;
  for (let b = 50; b <= 150; b++) {
    const beat = 60 / b; let s = 0;
    for (const d of io) { const r = d / (beat / 2), e = r - Math.round(r); s += Math.exp(-(e * e) / 0.02) * (Math.round(r) % 2 === 0 ? 1 : 0.6); }
    s *= 1 - Math.abs(b - 92) / 400; if (s > bs) { bs = s; best = b; }
  }
  return best;
}

/* ---------- timing: put each note on the beat grid, following small speed changes ---------- */
function quantize(ns, bpm, t0, sub) {
  const os = onsetsOf(ns); if (!os.length) return [];
  let unit = 60 / bpm / sub, u0 = unit;
  if (t0 == null || Math.abs(os[0] - t0) < unit * 0.5) t0 = os[0];
  const anchors = [[t0, 0]], pos = new Map(); let lastQ = 0;
  for (const t of os) {
    if (t < t0 - unit * 0.5) { pos.set(t, -1); continue; }
    const [at, aq] = anchors[anchors.length - 1]; let q = Math.round(aq + (t - at) / unit); if (q < lastQ) q = lastQ; if (q === lastQ && t - at > unit * 0.5 && anchors.length > 1) q = lastQ + 1;
    pos.set(t, q); lastQ = q; anchors.push([t, q]);
    const rec = anchors.slice(-8); if (rec[rec.length - 1][1] - rec[0][1] >= 4) {
      const n = rec.length, mx = rec.reduce((s, a) => s + a[1], 0) / n, my = rec.reduce((s, a) => s + a[0], 0) / n;
      let sxy = 0, sxx = 0; for (const [y, x] of rec) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
      if (sxx > 0) unit = Math.max(u0 * 0.75, Math.min(u0 * 1.33, unit * 0.5 + (sxy / sxx) * 0.5));
    }
  }
  const toQ = t => { let k = 0; while (k < anchors.length - 1 && anchors[k + 1][0] <= t) k++; const [at, aq] = anchors[k]; return aq + (t - at) / unit; };
  const out = []; let i = 0, cur = null;
  for (const n of ns) { const o = os.find(x => Math.abs(x - n.t) < 0.05 && x <= n.t + 1e-9) ?? n.t; const q = pos.get(o) ?? Math.round(toQ(n.t)); if (q < 0) continue;
    out.push({q, e: Math.max(q + 1, Math.round(toQ(n.t + n.d))), p: n.p}); }
  return out;
}

/* ---------- writing the score (ABC notation) ---------- */
function pickKey(qs) {
  let best = 'C', bs = 1e9;
  for (const k of ['C', 'G', 'F', 'D']) { const sc = {C: [0, 2, 4, 5, 7, 9, 11], G: [0, 2, 4, 6, 7, 9, 11], F: [0, 2, 4, 5, 7, 9, 10], D: [1, 2, 4, 6, 7, 9, 11]}[k];
    const bad = qs.filter(n => !sc.includes(n.p % 12)).length + (k === 'C' ? -0.5 : 0); if (bad < bs) { bs = bad; best = k; } }
  return best;
}
function pname(p, key, st) {
  const [L, acc] = (KEYS[key].fl ? NF : NS)[p % 12], o = Math.floor(p / 12) - 1;
  const cur = st[L + o] ?? (KEYS[key].sig[L] || ''); let pre = '';
  if (cur !== acc) { pre = acc || '='; st[L + o] = acc; }
  let s = o >= 5 ? L.toLowerCase() : L; if (o >= 6) s += "'".repeat(o - 5); if (o <= 3) s += ','.repeat(4 - o);
  return pre + s;
}
const OKLEN = [16, 12, 8, 6, 4, 3, 2, 1];
function voice(evs, unitsPerBar, total, key) {
  // evs: [{q,len,ps:[pitches]}] sorted, non-overlapping
  const bars = []; let bar = [], st = {}, pos = 0, used = 0;
  const push = (txt) => { bar.push(txt); };
  const emit = (ps, len) => {
    while (len > 0) {
      const room = unitsPerBar - used; let l = Math.min(len, room); l = OKLEN.find(x => x <= l);
      const tie = len - l > 0 && ps;
      if (ps) { const ns = ps.map(p => pname(p, key, st)); push((ns.length > 1 ? '[' + ns.join('') + ']' : ns[0]) + (l > 1 ? l : '') + (tie ? '-' : '')); }
      else push('z' + (l > 1 ? l : ''));
      used += l; len -= l; pos += l;
      if (used >= unitsPerBar) { bars.push(bar.join(' ')); bar = []; used = 0; st = {}; }
    }
  };
  for (const e of evs) { if (e.q > pos) emit(null, e.q - pos); emit(e.ps, e.len); }
  if (pos < total) emit(null, total - pos);
  if (bar.length) bars.push(bar.join(' '));
  return bars;
}
function handEvents(qs, nextOf, upb) {
  const by = new Map(); for (const n of qs) { if (!by.has(n.q)) by.set(n.q, []); by.get(n.q).push(n); }
  const starts = [...by.keys()].sort((a, b) => a - b), evs = [];
  starts.forEach((q, i) => {
    const grp = by.get(q), nx = starts[i + 1] ?? Infinity, end = Math.max(...grp.map(n => n.e));
    let len = (nx !== Infinity && nx - end <= nextOf) ? nx - q : Math.min(end, nx) - q; len = Math.max(1, len);
    if (nx === Infinity) { const be = Math.floor(q / upb) * upb + upb; if (q + len > be && q + len - be <= nextOf * 2) len = be - q; }
    evs.push({q, len, ps: [...new Set(grp.map(n => n.p))].sort((a, b) => a - b)});
  });
  return evs;
}
function build() {
  const qs = quantize(C.notes, C.qbpm, C.t0, C.sub); C.events = qs;
  const upb = C.ts * C.sub, key = pickKey(qs);
  const low = qs.filter(n => n.p < 60).length, two = C.hands === 'two' || (C.hands === 'auto' && low >= Math.max(2, qs.length * 0.12) && qs.some(n => n.p < 55));
  const rh = two ? qs.filter(n => n.p >= 60) : qs, lh = two ? qs.filter(n => n.p < 60) : [];
  const end = Math.max(...[rh, lh].filter(h => h.length).map(h => { const e = handEvents(h, C.sub, upb).pop(); return e.q + e.len; })), total = Math.ceil(end / upb) * upb;
  const v1 = voice(handEvents(rh, C.sub, upb), upb, total, key), v2 = two ? voice(handEvents(lh, C.sub, upb), upb, total, key) : null;
  const L = C.sub === 2 ? '1/8' : '1/16', per = C.ts === 2 ? 6 : 4;
  let abc = `X:1\nT:${$('cTitle').value.replace(/\n/g, ' ')}\nM:${C.ts}/4\nL:${L}\nQ:1/4=${C.qbpm}\n`;
  if (two) abc += `%%score {RH | LH}\nV:RH clef=treble\nV:LH clef=bass\n`;
  abc += `K:${key}\n`;
  for (let i = 0; i < v1.length; i += per) {
    const last = i + per >= v1.length, bl = last ? ' |]' : ' |';
    if (two) { abc += `[V:RH] ${v1.slice(i, i + per).join(' | ')}${bl}\n[V:LH] ${v2.slice(i, i + per).join(' | ')}${bl}\n`; }
    else abc += v1.slice(i, i + per).join(' | ') + bl + '\n';
  }
  C.abc = abc; C.two = two; C.key = key;
  ABCJS.renderAbc('cScore', abc, {responsive: 'resize', add_classes: true, paddingtop: 10, paddingbottom: 10});
  const keyN = {C: '다장조', G: '사장조', F: '바장조', D: '라장조'}[key];
  $('cInfo').textContent = `음표 ${qs.length}개 · ${v1.length}마디 · ${keyN} · ${two ? '양손' : '한 줄'}. 기계가 알아들은 거라 틀린 곳이 있을 수 있어요.`;
  paintSet(); paintFav(); saveCur();
}
$('cTitle').addEventListener('change', () => C.notes && build());
$('cTitle').addEventListener('input', () => { if (C.cur) saveCur(); });
$('cQm').onclick = () => { C.qbpm = Math.max(40, C.qbpm - 4); build(); };
$('cQp').onclick = () => { C.qbpm = Math.min(200, C.qbpm + 4); build(); };
$('cTs2').onclick = e => { const b = e.target.closest('[data-ts]'); if (b) { C.ts = +b.dataset.ts; build(); } };
$('cSub').onclick = e => { const b = e.target.closest('[data-sub]'); if (b) { C.sub = +b.dataset.sub; build(); } };
$('cHands').onclick = e => { const b = e.target.closest('[data-h]'); if (b) { C.hands = b.dataset.h; build(); } };
$('cAgain').onclick = () => { stopPlay(); C.cur = null; step(1); paintSet(); $('cTime').textContent = '0:00'; };

/* ---------- listening ---------- */
function stopPlay() {
  if (C.playing) { try { C.playing.stop?.(); C.playing.pause?.(); } catch {} C.playing = null; }
  $('cPlayRec').textContent = '▶ 녹음 듣기'; $('cPlayNotes').textContent = '▶ 악보 소리 듣기';
}
$('cPlayRec').onclick = () => {
  if (C.playing) return stopPlay(); if (!C.audio) return;
  const au = new Audio(URL.createObjectURL(C.audio)); au.onended = stopPlay; au.play(); C.playing = au; $('cPlayRec').textContent = '■ 멈추기';
};
$('cPlayNotes').onclick = () => {
  if (C.playing) return stopPlay(); if (!C.events) return;
  const a = ac(); a.resume(); const u = 60 / C.qbpm / C.sub, t0 = a.currentTime + 0.1, out = a.createGain(); out.gain.value = 0.25; out.connect(a.destination);
  let end = 0;
  for (const n of C.events) { const t = t0 + n.q * u, d = Math.max(0.15, (n.e - n.q) * u), f = 440 * 2 ** ((n.p - 69) / 12);
    for (const [m, v] of [[1, 1], [2, 0.35], [3, 0.12]]) { const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.3); }
    end = Math.max(end, t + d + 0.3); }
  const timer = setTimeout(stopPlay, (end - a.currentTime) * 1000);
  C.playing = {stop() { clearTimeout(timer); out.disconnect(); }}; $('cPlayNotes').textContent = '■ 멈추기';
};

/* ---------- saving as pages in the library ---------- */
async function svgToCanvas(svg, scale) {
  const cl = svg.cloneNode(true), vb = svg.viewBox.baseVal, w = vb && vb.width || svg.getBoundingClientRect().width, h = vb && vb.height || svg.getBoundingClientRect().height;
  cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.setAttribute('width', w); cl.setAttribute('height', h); cl.style.color = '#000';
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(cl));
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale); const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c;
}
async function makePages(abc) {
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-99999px;top:0;width:1100px;background:#fff;color:#000';
    document.body.append(box);
    ABCJS.renderAbc(box, abc, {staffwidth: 1000, oneSvgPerLine: true, paddingtop: 6, paddingbottom: 6, paddingleft: 10, paddingright: 10});
    const lines = []; for (const s of box.querySelectorAll('svg')) lines.push(await svgToCanvas(s, 1.15)); box.remove();
    const PW = 1240, PH = 1754, M = 60, pages = []; let pc = null, y = 0;
    const newPage = () => { pc = document.createElement('canvas'); pc.width = PW; pc.height = PH; const x = pc.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); pages.push(pc); y = M; };
    newPage();
    for (const l of lines) { const sc = Math.min(1, (PW - 2 * M) / l.width), h = l.height * sc; if (y + h > PH - M && y > M) newPage();
      pc.getContext('2d').drawImage(l, M, y, l.width * sc, h); y += h + 14; }
    { const last = pages[pages.length - 1], used = Math.max(Math.round(PW * 0.5), Math.ceil(y + M - 14));
      if (used < PH) { const c = document.createElement('canvas'); c.width = PW; c.height = used; c.getContext('2d').drawImage(last, 0, 0); pages[pages.length - 1] = c; } }
    return pages;
}
$('cSave').onclick = async () => {
  if (!C.abc || $('cSave').disabled) return; $('cSave').disabled = true; build();
  try {
    const pages = await makePages(C.abc), PW = 1240;
    const sc = {id: uid(), title: $('cTitle').value.trim() || '서하의 곡', pages: pages.length, last: 0, created: Date.now(), opened: 0, mode: 'wide',
      src: `서하가 연주해서 만든 악보 (${new Date().toLocaleDateString('ko-KR')})`, abc: C.abc};
    for (let i = 0; i < pages.length; i++) { const blob = await new Promise(r => pages[i].toBlob(r, 'image/png')); await DB.put('pages', {blob, w: PW, h: pages[i].height, ink: []}, sc.id + ':' + i); }
    sc.thumb = await makeThumb(pages[0]); await DB.put('scores', sc); await loadLib();
    toast(`"${sc.title}" 악보를 서재에 넣었어요`); closeCompose();
  } catch (e) { toast('저장하지 못했어요: ' + (e && e.message || e), 4000); }
  finally { $('cSave').disabled = false; }
};
/* ---------- 작곡 파일 / 나의 작품 ---------- */
function saveCur() {
  if (!C.cur) return; clearTimeout(saveCur.h);
  saveCur.h = setTimeout(async () => { const c = C.cur; if (!c) return;
    Object.assign(c, {title: $('cTitle').value.trim() || '서하의 곡', updated: Date.now(), notes: C.notes, t0: C.t0, qbpm: C.qbpm, ts: C.ts, sub: C.sub, hands: C.hands, abc: C.abc, key: C.key});
    try { const svg = $('cScore').querySelector('svg'); if (svg) { const cv = await svgToCanvas(svg, 0.6); c.thumb = await makeThumb(cv); } } catch {}
    try { await DB.put('comps', c); } catch (e) { toast('작곡 파일 저장 실패: ' + (e && e.message || e), 3500); } }, 500);
}
function paintFav() { const f = C.cur && C.cur.fav; $('cFav').textContent = f ? '★ 나의 작품' : '☆ 나의 작품에 넣기'; $('cFav').style.color = f ? '#d99a00' : ''; }
$('cFav').onclick = () => { if (!C.cur) return; C.cur.fav = !C.cur.fav; paintFav(); saveCur(); toast(C.cur.fav ? '나의 작품에 넣었어요' : '나의 작품에서 뺐어요'); };
const dstr = t => new Date(t).toLocaleDateString('ko-KR', {year: 'numeric', month: 'short', day: 'numeric'});
async function showList(which) {
  C.listTab = which; tabSel(which); for (const k of [1, 2, 3]) $('cStep' + k).hidden = true; $('cList').hidden = false;
  const all = (await DB.all('comps')).sort((a, b) => (b.updated || b.created) - (a.updated || a.created)), list = which === 'fav' ? all.filter(c => c.fav) : all;
  $('cListH').textContent = which === 'fav' ? '별표(★)를 누른 작품만 모여요. 길게 누르면 공유할 수 있어요.' : '녹음해서 만든 악보가 모두 여기 저장돼요. 누르면 열고, 길게 누르면 공유할 수 있어요.';
  $('cGrid').innerHTML = list.map(c => `<div class="cf" data-cid="${esc(c.id)}"><div class="th">${c.thumb ? `<img src="${c.thumb}" alt="">` : ''}</div>
    <div class="mt"><b>${esc(c.title || '서하의 곡')}</b><span>${dstr(c.created)} · ${Math.floor((c.dur || 0) / 60)}:${String((c.dur || 0) % 60).padStart(2, '0')}</span></div>
    <button class="star" data-star="${esc(c.id)}" aria-label="나의 작품">${c.fav ? '★' : '☆'}</button></div>`).join('');
  $('cEmpty').hidden = list.length > 0;
  $('cEmpty').textContent = which === 'fav' ? '아직 나의 작품이 없어요. 작곡 파일에서 ☆를 눌러 골라 보세요.' : '아직 작곡 파일이 없어요. "새로 만들기"에서 피아노를 녹음해 보세요.';
}
const esc = s => String(s).replace(/[&<>"']/g, m => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[m]));
async function openFile(id) {
  const c = await DB.get('comps', id), buf = await DB.get('caudio', id); if (!c) return;
  await loadTools(); stopPlay();
  C.cur = c; C.notes = c.notes; C.t0 = c.t0; C.qbpm = c.qbpm; C.ts = c.ts; C.sub = c.sub; C.hands = c.hands;
  C.audio = buf ? new Blob([buf], {type: c.mime || 'audio/wav'}) : null; $('cTitle').value = c.title || '';
  for (const k of [1, 2]) $('cStep' + k).hidden = true; $('cList').hidden = true; $('cStep3').hidden = false; tabSel(null); build();
}
// tap = open, long press = share sheet
let lp = null;
$('cGrid').addEventListener('contextmenu', e => e.preventDefault());
$('cGrid').addEventListener('pointerdown', e => { const card = e.target.closest('.cf'); if (!card || e.target.closest('.star')) return;
  card.classList.add('press'); lp = {card, x: e.clientX, y: e.clientY, fired: false, t: setTimeout(() => { lp.fired = true; card.classList.remove('press'); navigator.vibrate?.(20); openSheet(card.dataset.cid); }, 550)}; });
$('cGrid').addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 12) { clearTimeout(lp.t); lp.card.classList.remove('press'); lp = null; } });
const lpEnd = e => { if (!lp) return; clearTimeout(lp.t); lp.card.classList.remove('press'); const q = lp; lp = null; if (!q.fired && e.type === 'pointerup') openFile(q.card.dataset.cid); };
$('cGrid').addEventListener('pointerup', lpEnd); $('cGrid').addEventListener('pointercancel', lpEnd);
$('cGrid').addEventListener('click', async e => { const st = e.target.closest('[data-star]'); if (!st) return; e.stopPropagation();
  const c = await DB.get('comps', st.dataset.star); if (!c) return; c.fav = !c.fav; await DB.put('comps', c); showList(C.listTab); });

/* share sheet: files are prepared when it opens, so the share button works right away on iPad */
let SH = null;
const fname = t => (t || '서하의 곡').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || '서하의 곡';
async function openSheet(id) {
  const c = await DB.get('comps', id); if (!c) return; SH = {c, score: null, audio: null};
  $('cSheetH').textContent = c.title || '서하의 곡'; $('cSheetP').textContent = '준비하는 중…'; $('cShFav').textContent = c.fav ? '★ 나의 작품에서 빼기' : '☆ 나의 작품에 넣기';
  for (const b of ['cShAll', 'cShScore', 'cShAudio']) $(b).disabled = true; $('cSheet').hidden = false;
  try {
    const buf = await DB.get('caudio', id), ext = /wav/.test(c.mime) ? 'wav' : /webm/.test(c.mime) ? 'webm' : /mpeg|mp3/.test(c.mime) ? 'mp3' : 'm4a';
    if (buf) SH.audio = new File([buf], fname(c.title) + '.' + ext, {type: c.mime || 'audio/wav'});
    await loadTools(); const pages = await makePages(c.abc);
    SH.score = []; for (let i = 0; i < pages.length; i++) { const b = await new Promise(r => pages[i].toBlob(r, 'image/png')); SH.score.push(new File([b], fname(c.title) + (pages.length > 1 ? '-' + (i + 1) : '') + '.png', {type: 'image/png'})); }
    $('cSheetP').textContent = '메일, 카카오톡, 인스타그램 등으로 보낼 수 있어요.';
  } catch (e) { $('cSheetP').textContent = '준비하지 못했어요: ' + (e && e.message || e); }
  $('cShAll').disabled = !(SH.score || SH.audio); $('cShScore').disabled = !SH.score; $('cShAudio').disabled = !SH.audio;
}
async function shareFiles(files) {
  if (!files.length) return; const title = SH.c.title || '서하의 곡';
  if (navigator.canShare && navigator.canShare({files})) {
    try { await navigator.share({files, title, text: `${title} - 서하가 피아노로 만든 곡`}); } catch (e) { if (e.name !== 'AbortError') toast('공유하지 못했어요: ' + e.message, 3500); }
  } else { for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); }
    toast('이 브라우저는 공유를 지원하지 않아 파일로 내려받았어요', 3500); }
}
$('cShAll').onclick = () => shareFiles([...(SH.score || []), ...(SH.audio ? [SH.audio] : [])]);
$('cShScore').onclick = () => shareFiles(SH.score || []);
$('cShAudio').onclick = () => shareFiles(SH.audio ? [SH.audio] : []);
$('cShNo').onclick = () => { $('cSheet').hidden = true; };
$('cShFav').onclick = async () => { SH.c.fav = !SH.c.fav; await DB.put('comps', SH.c); if (C.cur && C.cur.id === SH.c.id) { C.cur.fav = SH.c.fav; paintFav(); } $('cSheet').hidden = true; showList(C.listTab); };
$('cShRen').onclick = async () => { const t = prompt('새 이름', SH.c.title || ''); if (t == null) return; SH.c.title = t.trim() || SH.c.title; SH.c.abc = (SH.c.abc || '').replace(/^T:.*$/m, 'T:' + SH.c.title.replace(/\n/g, ' '));
  await DB.put('comps', SH.c); $('cSheet').hidden = true; showList(C.listTab); };
$('cShDel').onclick = async () => { if (!confirm(`"${SH.c.title}"을(를) 지울까요? 녹음과 악보가 모두 지워져요.`)) return;
  await DB.del('comps', SH.c.id); await DB.del('caudio', SH.c.id); if (C.cur && C.cur.id === SH.c.id) C.cur = null; $('cSheet').hidden = true; showList(C.listTab); };
$('cShare').onclick = () => { if (C.cur) { clearTimeout(saveCur.h); const c = C.cur; Object.assign(c, {title: $('cTitle').value.trim() || '서하의 곡', abc: C.abc});
  DB.put('comps', Object.assign(c, {notes: C.notes, t0: C.t0, qbpm: C.qbpm, ts: C.ts, sub: C.sub, hands: C.hands, updated: Date.now()})).then(() => openSheet(c.id)); } };

// for testing
window.__comp = C;
})();
