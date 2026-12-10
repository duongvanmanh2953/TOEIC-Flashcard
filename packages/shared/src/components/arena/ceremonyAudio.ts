const clips = {
  crowd: '/audio/quiz/crowd-cheer.wav',
  applause: '/audio/quiz/audience-applause.wav',
  fanfare: '/audio/quiz/victory-fanfare.wav',
  firework: '/audio/quiz/firework-burst.wav',
  trophy: '/audio/quiz/trophy-reveal.wav',
};

type Clip = keyof typeof clips;
let context: AudioContext | undefined;
let audioEnabled = false;
let generation = 0;
const buffers = new Map<Clip, Promise<AudioBuffer>>();
const playing = new Set<AudioBufferSourceNode>();

export function enableCeremonyAudio() {
  try {
    const Audio = window.AudioContext;
    if (!Audio) return;
    context ??= new Audio();
    audioEnabled = true;
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    audioEnabled = false;
  }
}

export function stopCeremonyAudio() {
  generation++;
  for (const source of playing) source.stop();
  playing.clear();
}

export async function playCeremonyAudio(clip: Clip, volume: number) {
  const ctx = context;
  if (!audioEnabled || !ctx || ctx.state !== 'running' || document.hidden) return;
  const current = generation;
  let sound = buffers.get(clip);
  if (!sound) {
    sound = fetch(clips[clip]).then(response => {
      if (!response.ok) throw new Error('Audio unavailable');
      return response.arrayBuffer();
    }).then(data => ctx.decodeAudioData(data));
    buffers.set(clip, sound);
  }
  let buffer: AudioBuffer;
  try {
    buffer = await sound;
  } catch {
    if (buffers.get(clip) === sound) buffers.delete(clip);
    return;
  }
  if (current !== generation || ctx.state !== 'running' || document.hidden) return;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.value = volume;
  source.connect(gain).connect(ctx.destination);
  playing.add(source);
  source.onended = () => {
    playing.delete(source);
    source.disconnect();
    gain.disconnect();
  };
  source.start();
}
