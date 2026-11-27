const fallbackState = {
  project: "Ingrid Drums & Solo Studio",
  bpm: 124,
  swing: 0.1,
  activePatternId: "pattern_d",
  patterns: [],
  songSections: []
};

let state = structuredClone(fallbackState);
let activeStep = -1;
let sequencerStep = 0;
let isPlaying = false;
let audioContext;
let masterGain;
let noiseBuffer;
let schedulerTimer;
let nextStepTime = 0;
let octave = 3;
let soloScale = "A Minor";

const drumIds = ["kick","snare","hihat_closed","hihat_open","tom_high","tom_low","clap","crash"];
const drumNames = ["Punch Kick","Snappy Snare","Closed Hat","Open Hat","High Tom","Floor Tom","Electro Clap","Crash Cymbal"];

async function boot() {
  try {
    const response = await fetch("ingrid-project-1792016968088.json");
    if (response.ok) state = await response.json();
  } catch (_) {}

  if (!state.patterns || !state.patterns.length) createStarterPatterns();
  bindUI();
  renderAll();
  checkStatus();
}

function createStarterPatterns() {
  state.patterns = ["A","B","C","D","E"].map((letter, patternIndex) => ({
    id: `pattern_${letter.toLower}`,
    name: `Pattern ${letter}: ${["Intro","Verse","Chorus","Drum Solo","Outro"][patternIndex]}`,
    description: "Generated rhythm pattern",
    tracks: drumIds.map((id, trackIndex) => ({
      id,
      name: drumNames[trackIndex],
      muted: false,
      soloed: false,
      volume: 0.8,
      steps: Array.from({length:16}, (_, step) => patternIndex === 3
        ? (trackIndex === 0 && (step === 0 || step === 8))
          || (trackIndex === 1 && step % 4 === 2)
          || (trackIndex === 3 && step % 2 === 0)
        : (trackIndex === 0 && (step === 0 || step === 8))
          || (trackIndex === 1 && step === 4 || step === 12)
          || (trackIndex === 2 && step % 2 === 0)),
      accents: Array(16).fill(false)
    })),
    soloNotes: []
  }));
  state.songSections = [];
}

function bindUI() {
  document.querySelectorAll(".nav-tab").forEach(button => {
    button.addEventListener("click", () => switchView(button.dataset.view));
  });
  document.getElementById("brandButton").addEventListener("click", () => switchView("sequencer"));
  document.getElementById("playButton").addEventListener("click", togglePlayback);
  document.getElementById("stopButton").addEventListener("click", stopPlayback);
  document.getElementById("bpmInput").addEventListener("change", event => {
    state.bpm = clamp(Number(event.target.value) || 124, 40, 240);
    event.target.value = state.bpm;
  });
  document.getElementById("swingInput").addEventListener("input", event => {
    state.swing = Number(event.target.value) / 100;
    document.getElementById("swingValue").textContent = `${event.target.value}%`;
  });
  document.getElementById("clearPattern").addEventListener("click", clearActivePattern);
  document.getElementById("randomPattern").addEventListener("click", randomizeActivePattern);
  document.getElementById("octaveDown").addEventListener("click", () => setOctave(octave - 1));
  document.getElementById("octaveUp").addEventListener("click", () => setOctave(octave + 1));
  document.getElementById("keySelect").addEventListener("change", event => { soloScale = event.target.value; renderKeyboard(); });
  document.getElementById("exportButton").addEventListener("click", exportProject);
  document.getElementById("addSection").addEventListener("click", addSection);

  document.querySelectorAll("#sizeOptions button").forEach(button => button.addEventListener("click", () => selectOption("sizeOptions", button)));
  document.querySelectorAll("#ratioOptions button").forEach(button => button.addEventListener("click", () => selectOption("ratioOptions", button)));
  document.getElementById("generateImage").addEventListener("click", generateImage);
  document.getElementById("generateVideo").addEventListener("click", generateVideo);
  bindUpload();
}

function switchView(view) {
  document.querySelectorAll(".nav-tab").forEach(tab => tab.classList.toggle("active", tab.dataset.view === view));
  document.querySelectorAll(".view").forEach(panel => panel.classList.remove("active"));
  document.getElementById(`${view}View`).classList.add("active");
}

function renderAll() {
  document.getElementById("bpmInput").value = state.bpm;
  document.getElementById("swingInput").value = Math.round(state.swing * 100);
  document.getElementById("swingValue").textContent = `${Math.round(state.swing * 100)}%`;
  document.getElementById("projectName").textContent = state.project.toUpperCase();
  renderPatternSelector();
  renderSequencer();
  renderKeyboard();
  renderSong();
}

function activePattern() {
  return state.patterns.find(pattern => pattern.id === state.activePatternId) || state.patterns[0];
}

function renderPatternSelector() {
  const selector = document.getElementById("patternSelector");
  selector.innerHTML = "";
  state.patterns.forEach(pattern => {
    const button = document.createElement("button");
    button.className = `pattern-button${pattern.id === state.activePatternId ? " active" : ""}`;
    button.textContent = pattern.id.slice(-1).toUpperCase();
    button.title = pattern.name;
    button.addEventListener("click", () => {
      state.activePatternId = pattern.id;
      renderAll();
    });
    selector.appendChild(button);
  });
}

function renderSequencer() {
  const pattern = activePattern();
  if (!pattern) return;
  document.getElementById("patternTitle").textContent = pattern.name;
  const stepHead = document.getElementById("stepHead");
  stepHead.innerHTML = '<b></b>';
  for (let step = 0; step < 16; step++) {
    const label = document.createElement("b");
    label.textContent = String(step + 1).padStart(2,"0");
    label.className = `${step % 4 === 0 ? "beat " : ""}${step === activeStep ? "current" : ""}`;
    stepHead.appendChild(label);
  }

  const grid = document.getElementById("drumGrid");
  grid.innerHTML = "";
  pattern.tracks.forEach(track => {
    const row = document.createElement("div");
    row.className = "drum-row";
    const info = document.createElement("div");
    info.className = "track-info";
    info.innerHTML = `<div class="track-switches">
      <button class="mute${track.muted ? " muted" : ""}" title="Mute"></button>
      <button class="solo${track.soloed ? " soloed" : ""}" title="Solo"></button>
    </div><span class="track-name">${track.name}</span>`;
    const muteButton = info.querySelector(".mute");
    const soloButton = info.querySelector(".solo");
    muteButton.addEventListener("click", () => { track.muted = !track.muted; renderSequencer(); });
    soloButton.addEventListener("click", () => { track.soloed = !track.soloed; renderSequencer(); });
    row.appendChild(info);

    for (let step = 0; step < 16; step++) {
      const cell = document.createElement("button");
      cell.className = `step-cell${step % 4 === 0 ? " beat" : ""}${track.steps[step] ? " active" : ""}${track.accents?.[step] ? " accent" : ""}${step === activeStep ? " current" : ""}`;
      cell.setAttribute("aria-label", `${track.name}, step ${step + 1}`);
      cell.addEventListener("click", () => {
        track.steps[step] = !track.steps[step];
        if (track.steps[step]) previewDrum(track.id);
        renderSequencer();
      });
      cell.addEventListener("contextmenu", event => {
        event.preventDefault();
        track.accents = track.accents || Array(16).fill(false);
        track.accents[step] = !track.accents[step];
        renderSequencer();
      });
      row.appendChild(cell);
    }
    grid.appendChild(row);
  });
}

function clearActivePattern() {
  activePattern().tracks.forEach(track => {
    track.steps.fill(false);
    track.accents.fill(false);
  });
  renderSequencer();
  notify("Pattern cleared");
}

function randomizeActivePattern() {
  const pattern = activePattern();
  pattern.tracks.forEach((track, trackIndex) => {
    track.steps = track.steps.map((_, step) => {
      if (trackIndex === 0) return step === 0 || step === 8 || Math.random() > .82;
      if (trackIndex === 1) return step === 4 || step === 12 || Math.random() > .88;
      if (trackIndex === 2) return step % 2 === 0 && Math.random() > .18;
      return Math.random() > .86;
    });
  });
  renderSequencer();
  notify("New groove generated");
}

function renderKeyboard() {
  const keyboard = document.getElementById("keyboard");
  keyboard.innerHTML = "";
  const names = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  const scaleIntervals = scaleIntervalsFor(soloScale);
  const root = rootMidi(soloScale);
  for (let midi = root - 12; midi <= root + 12; midi++) {
    const name = names[((midi % 12) + 12) % 12];
    const key = document.createElement("button");
    const black = name.includes("#");
    key.className = `piano-key${black ? " black" : ""}`;
    key.innerHTML = `<span>${name}${Math.floor(midi/12)-1}</span>`;
    const relative = ((midi - root) % 12 + 12) % 12;
    if (scaleIntervals.includes(relative)) key.classList.add("active-note");
    key.addEventListener("pointerdown", event => {
      event.preventPointerCapture?.();
      key.classList.add("pressed");
      previewSolo(midi);
      addRecordedSoloNote(midi, name);
    });
    key.addEventListener("pointerup", () => key.classList.remove("pressed"));
    key.addEventListener("pointerleave", () => key.classList.remove("pressed"));
    keyboard.appendChild(key);
  }
  document.getElementById("octaveValue").textContent = octave;
}

function rootMidi(key) {
  const rootName = key.split(" ")[0];
  const pcs = {C:0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,F:5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11};
  return 12 * octave + (pcs[rootName] ?? 9);
}

function scaleIntervalsFor(key) {
  const mode = key.split(" ")[1]?.toLowerCase();
  return {
    major:[0,2,4,5,7,9,11], ionian:[0,2,4,5,7,9,11],
    minor:[0,2,3,5,7,8,10], aeolian:[0,2,3,5,7,8,10],
    dorian:[0,2,3,5,7,9,10], phrygian:[0,1,3,5,7,8,10],
    lydian:[0,2,4,6,7,9,11], mixolydian:[0,2,4,5,7,9,10]
  }[mode] || [0,2,3,5,7,8,10];
}

function setOctave(next) {
  octave = clamp(next, 2, 6);
  renderKeyboard();
}

function addRecordedSoloNote(midi, name) {
  const pattern = activePattern();
  const step = activeStep >= 0 ? activeStep : 0;
  const existing = pattern.soloNotes.findIndex(note => note.step === step);
  const note = {step, note:`${name}${Math.floor(midi/12)-1}`, freq:midiToFreq(midi), durationSteps:2};
  if (existing >= 0) pattern.soloNotes[existing] = note;
  else pattern.soloNotes.push(note);
}

function midiToFreq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

function renderSong() {
  const timeline = document.getElementById("songTimeline");
  timeline.innerHTML = "";
  if (!state.songSections.length) {
    state.songSections = [
      {id:"sec_1",patternId:"pattern_a",name:"Intro",repeats:4},
      {id:"sec_2",patternId:"pattern_b",name:"Verse",repeats:4},
      {id:"sec_3",patternId:"pattern_c",name:"Chorus",repeats:4},
      {id:"sec_4",patternId:"pattern_d",name:"Drum Solo",repeats:4},
      {id:"sec_5",patternId:"pattern_e",name:"Outro",repeats:2}
    ];
  }
  state.songSections.forEach((section, index) => {
    const card = document.createElement("article");
    card.className = `section-card${section.patternId === state.activePatternId ? " active" : ""}`;
    card.innerHTML = `<span class="section-number">${String(index + 1).padStart(2,"0")}</span><h2>${section.name}</h2><p>${section.repeats} × ${section.patternId.slice(-1).toUpperCase()}</p><div class="repeat-bars">${Array.from({length:section.repeats},()=>"<i></i>").join("")}</div>`;
    card.addEventListener("click", () => {
      state.activePatternId = section.patternId;
      renderAll();
    });
    timeline.appendChild(card);
  });
}

function addSection() {
  const number = state.songSections.length + 1;
  state.songSections.push({id:`sec_${Date.now()}`,patternId:state.activePatternId,name:`Section ${number}`,repeats:4});
  renderSong();
  notify("Section added");
}

function ensureAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioContext.createGain();
    masterGain.gain.value = .75;
    masterGain.connect(audioContext.destination);
    noiseBuffer = createNoiseBuffer();
  }
  if (audioContext.state === "suspended") audioContext.resume();
}

function createNoiseBuffer() {
  const buffer = audioContext.createBuffer(1, audioContext.sampleRate, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
  return buffer;
}

function togglePlayback() {
  if (isPlaying) stopPlayback();
  else startPlayback();
}

function startPlayback() {
  ensureAudio();
  isPlaying = true;
  activeStep = 0;
  sequencerStep = 0;
  nextStepTime = audioContext.currentTime + .03;
  document.getElementById("playButton").classList.add("playing");
  document.querySelector(".transport").classList.add("playing");
  document.querySelector(".play-label").textContent = "PAUSE";
  scheduler();
  schedulerTimer = setInterval(scheduler,25);
}

function stopPlayback() {
  isPlaying = false;
  clearInterval(schedulerTimer);
  schedulerTimer = null;
  activeStep = -1;
  sequencerStep = 0;
  document.getElementById("playButton").classList.remove("playing");
  document.querySelector(".transport").classList.remove("playing");
  document.querySelector(".play-label").textContent = "PLAY";
  document.getElementById("stepStatus").textContent = "STEP 01 / 16";
  renderSequencer();
}

function scheduler() {
  if (!isPlaying) return;
  const stepSeconds = (60 / state.bpm) / 4;
  while (nextStepTime < audioContext.currentTime + .1) {
    const pattern = activePattern();
    const scheduledStep = sequencerStep;
    const swingOffset = scheduledStep % 2 ? stepSeconds * state.swing * .66 : 0;
    const triggerTime = nextStepTime + swingOffset;
    schedulePattern(pattern, scheduledStep, triggerTime, stepSeconds);
    setTimeout(() => {
      if (!isPlaying) return;
      document.getElementById("stepStatus").textContent = `STEP ${String(scheduledStep+1).padStart(2,"0")} / 16`;
      activeStep = scheduledStep;
      renderSequencer();
    }, Math.max(0,(triggerTime-audioContext.currentTime)*1000));
    nextStepTime += stepSeconds;
    sequencerStep = (sequencerStep + 1) % 16;
  }
}

function schedulePattern(pattern, step, time, stepSeconds) {
  const anySolo = pattern.tracks.some(track => track.soloed);
  pattern.tracks.forEach(track => {
    if (track.muted || (anySolo && !track.soloed) || !track.steps[step]) return;
    triggerDrum(track.id, time, track.volume * (track.accents?.[step] ? 1.1 : .85));
  });
  pattern.soloNotes.forEach(note => {
    if (note.step === step) triggerSolo(note.freq, time, Math.max(.05,note.durationSteps*stepSeconds*.92));
  });
}

function previewDrum(id) {
  ensureAudio();
  triggerDrum(id, audioContext.currentTime, .7);
}

function triggerDrum(id, time, amount) {
  ensureAudio();
  if (id === "kick") playKick(time, amount);
  else if (id === "snare") playSnare(time, amount);
  else if (id.includes("tom")) playTom(time, amount, id === "tom_high" ? 190 : 125);
  else if (id === "clap") playClap(time, amount);
  else playHat(time, amount, id === "hihat_open" ? .28 : id === "crash" ? .75 : .06);
}

function playKick(time, amount) {
  const osc=audioContext.createOscillator(), gain=audioContext.createGain();
  osc.type="sine"; osc.frequency.setValueAtTime(145,time); osc.frequency.exponentialRampToValueAtTime(42,time+.14);
  gain.gain.setValueAtTime(amount,time); gain.gain.exponentialRampToValueAtTime(.001,time+.32);
  osc.connect(gain); gain.connect(masterGain); osc.start(time); osc.stop(time+.34);
}
function playSnare(time, amount) {
  const noise=audioContext.createBufferSource(), filter=audioContext.createBiquadFilter(), gain=audioContext.createGain();
  noise.buffer=noiseBuffer; filter.type="highpass"; filter.frequency.value=1100;
  gain.gain.setValueAtTime(amount*.7,time); gain.gain.exponentialRampToValueAtTime(.001,time+.18);
  noise.connect(filter); filter.connect(gain); gain.connect(masterGain); noise.start(time); noise.stop(time+.19);
  playTom(time,amount*.45,185);
}
function playHat(time, amount, decay) {
  const noise=audioContext.createBufferSource(), filter=audioContext.createBiquadFilter(), gain=audioContext.createGain();
  noise.buffer=noiseBuffer; filter.type="highpass"; filter.frequency.value=7200;
  gain.gain.setValueAtTime(amount*.55,time); gain.gain.exponentialRampToValueAtTime(.001,time+decay);
  noise.connect(filter); filter.connect(gain); gain.connect(masterGain); noise.start(time); noise.stop(time+decay+.02);
}
function playTom(time, amount, start) {
  const osc=audioContext.createOscillator(), gain=audioContext.createGain();
  osc.type="sine"; osc.frequency.setValueAtTime(start,time); osc.frequency.exponentialRampToValueAtTime(start*.5,time+.2);
  gain.gain.setValueAtTime(amount*.8,time); gain.gain.exponentialRampToValueAtTime(.001,time+.24);
  osc.connect(gain); gain.connect(masterGain); osc.start(time); osc.stop(time+.25);
}
function playClap(time, amount) {
  const noise=audioContext.createBufferSource(), filter=audioContext.createBiquadFilter(), gain=audioContext.createGain();
  noise.buffer=noiseBuffer; filter.type="bandpass"; filter.frequency.value=1600;
  gain.gain.setValueAtTime(amount*.7,time); gain.gain.exponentialRampToValueAtTime(.001,time+.22);
  noise.connect(filter); filter.connect(gain); gain.connect(masterGain); noise.start(time); noise.stop(time+.24);
}
function previewSolo(midi) {
  ensureAudio();
  triggerSolo(midiToFreq(midi), audioContext.currentTime, .35);
}
function triggerSolo(freq, time, duration) {
  const osc=audioContext.createOscillator(), filter=audioContext.createBiquadFilter(), gain=audioContext.createGain();
  osc.type="sawtooth"; osc.frequency.setValueAtTime(freq,time);
  filter.type="lowpass"; filter.frequency.setValueAtTime(freq*4,time); filter.frequency.exponentialRampToValueAtTime(freq*1.5,time+duration);
  gain.gain.setValueAtTime(.001,time); gain.gain.linearRampToValueAtTime(.16,time+.015); gain.gain.exponentialRampToValueAtTime(.001,time+duration);
  osc.connect(filter); filter.connect(gain); gain.connect(masterGain); osc.start(time); osc.stop(time+duration+.02);
}

function exportProject() {
  const blob = new Blob([JSON.stringify(state,null,2)], {type:"application/json"});
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "ingrid-project.json";
  link.click();
  URL.revokeObjectURL(link.href);
  notify("Project exported");
}

function selectOption(groupId, selected) {
  document.querySelectorAll(`#${groupId} button`).forEach(button => button.classList.toggle("active",button === selected));
}

function bindUpload() {
  const input=document.getElementById("photoInput"), zone=document.getElementById("uploadZone");
  input.addEventListener("change", () => {
    const file=input.files[0]; if (!file) return;
    const reader=new FileReader();
    reader.onload=() => { zone.style.backgroundImage=`url("${reader.result}")`; zone.classList.add("has-image"); document.getElementById("uploadLabel").textContent=file.name; };
    reader.readAsDataURL(file);
  });
}

async function generateImage() {
  const prompt=document.getElementById("imagePrompt").value;
  const size=document.querySelector("#sizeOptions button.active").textContent;
  try {
    const response=await fetch("/api/generate-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,size})});
    const result=await response.json();
    document.getElementById("imageStatus").textContent="READY"; document.getElementById("imageStatus").classList.add("ready");
    document.getElementById("artPreview").classList.add("image-ready");
    notify(result.message);
  } catch (_) { notify("Image service unavailable"); }
}

async function generateVideo() {
  const prompt=document.getElementById("videoPrompt").value;
  const ratio=document.querySelector("#ratioOptions button.active").textContent;
  try {
    const response=await fetch("/api/generate-video",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,ratio})});
    const result=await response.json();
    document.getElementById("videoStatus").textContent="READY"; document.getElementById("videoStatus").classList.add("ready");
    notify(result.message);
  } catch (_) { notify("Video service unavailable"); }
}

async function checkStatus() {
  try {
    const response=await fetch("/api/status");
    const result=await response.json();
    document.getElementById("engineStatus").textContent=`ENGINE READY · ${result.imageProvider.toUpperCase()}`;
  } catch (_) {}
}

let toastTimer;
function notify(message) {
  const toast=document.getElementById("toast");
  toast.textContent=message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove("show"),2600);
}
function clamp(value,min,max) { return Math.max(min,Math.min(max,value)); }

boot();
