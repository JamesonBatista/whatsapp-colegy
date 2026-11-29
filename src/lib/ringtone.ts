let context: AudioContext | null = null;
let timer: number | null = null;

function beep() {
  if (!context) return;
  const now = context.currentTime;
  for (const offset of [0, 0.35]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 440;
    gain.gain.setValueAtTime(0, now + offset);
    gain.gain.linearRampToValueAtTime(0.25, now + offset + 0.02);
    gain.gain.linearRampToValueAtTime(0, now + offset + 0.28);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now + offset);
    oscillator.stop(now + offset + 0.3);
  }
}

export function startRingtone() {
  if (timer !== null) return;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    context = context ?? new Ctor();
    void context.resume();
    beep();
    timer = window.setInterval(beep, 2000);
    navigator.vibrate?.([400, 200, 400]);
  } catch {
    // Sem áudio disponível: a tela de chamada continua aparecendo.
  }
}

export function stopRingtone() {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
}
