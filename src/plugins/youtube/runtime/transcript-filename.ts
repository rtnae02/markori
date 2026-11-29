function sanitizeFilenameSegment(value: string) {
  return value
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 96) || "YouTube Transcript";
}

export type TranscriptFilenameMode = "videoTitle" | "generated";

export type TranscriptFilenameInput = {
  title: string;
  videoId: string;
};

export function createTranscriptMarkdownFilenames(
  documents: readonly TranscriptFilenameInput[],
  mode: TranscriptFilenameMode = "videoTitle",
  date = new Date().toISOString().slice(0, 10),
) {
  const occurrences = new Map<string, number>();
  return documents.map((document) => {
    const base = mode === "generated"
      ? `youtube_transcripts_${date}`
      : sanitizeFilenameSegment(document.title);
    const normalizedBase = base.toLocaleLowerCase();
    const occurrence = (occurrences.get(normalizedBase) ?? 0) + 1;
    occurrences.set(normalizedBase, occurrence);
    return `${base}${occurrence > 1 ? ` (${occurrence})` : ""}.md`;
  });
}
