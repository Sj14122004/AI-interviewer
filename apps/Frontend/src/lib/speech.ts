const PER_SECOND = 60;

export type Speech = { audio: HTMLAudioElement; levels: number[] };

// How loud the voice is at each moment, from 0 to 1. Worked out from the file
// rather than from the playing sound, so it can never interrupt playback.
export async function speechLevels(blob: Blob): Promise<number[]> {
  const buffer = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await blob.arrayBuffer());
  const samples = buffer.getChannelData(0);
  const size = Math.floor(buffer.sampleRate / PER_SECOND);
  const levels: number[] = [];

  for (let start = 0; start < samples.length; start += size) {
    let sum = 0;
    const end = Math.min(start + size, samples.length);
    for (let i = start; i < end; i++) sum += samples[i]! ** 2;
    levels.push(Math.sqrt(sum / (end - start)));
  }

  const peak = levels.reduce((top, level) => Math.max(top, level), 0.001);
  return levels.map((level) => Math.min(1, (level / peak) * 1.3));
}

export function levelNow({ audio, levels }: Speech) {
  if (audio.paused) return 0;
  return levels[Math.floor(audio.currentTime * PER_SECOND)] ?? 0;
}
