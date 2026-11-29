import type { YoutubeTranscriptItem } from './transcript-model.ts';
export type TranscriptTrackOption = {
  id: string;
  languageCode: string;
  label: string;
  automatic: boolean;
};
export function activeTranscriptRow(items: readonly YoutubeTranscriptItem[], milliseconds: number) {
  if (!Number.isFinite(milliseconds))
    return -1;
  let low = 0, high = items.length - 1, result = -1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    if (items[middle].startMs <= milliseconds) {
      result = middle;
      low = middle + 1;
    }
    else
      high = middle - 1;
  }
  return result;
}
export function transcriptTimestamp(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map(value => String(value).padStart(2, '0'));
  if (seconds >= 3600)
    parts.unshift(String(Math.floor(seconds / 3600)));
  return parts.join(':');
}
export function transcriptTimeLink(videoId: string, milliseconds: number) {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${Math.max(0, Math.floor(milliseconds / 1000))}s`;
}
