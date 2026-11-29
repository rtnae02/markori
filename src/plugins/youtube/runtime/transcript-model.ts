import {
  getDefaultYoutubeTranscriptSettings,
  selectedYoutubeTranscriptPrompt,
  type YoutubeTranscriptSettings,
} from "../transcript-settings-model.ts";

export type YoutubeTranscriptItem = {
  startMs: number;
  text: string;
};

export type YoutubeTranscriptMarkdownInput = {
  title: string;
  videoId: string;
  items: readonly YoutubeTranscriptItem[];
  channel?: string;
  date?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeCaptionText(value: unknown) {
  return String(value ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeYoutubeHandle(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function extractYoutubeChannelHandle(...values: unknown[]) {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (!text) {
      continue;
    }

    let segment = text.startsWith("@") ? text : "";
    if (!segment) {
      try {
        const url = new URL(text, "https://www.youtube.com");
        if (
          url.hostname !== "www.youtube.com"
          && url.hostname !== "youtube.com"
          && url.hostname !== "m.youtube.com"
        ) {
          continue;
        }
        segment = url.pathname.split("/").find((part) => part.startsWith("@"))
          ?? "";
      } catch {
        continue;
      }
    }

    const handle = decodeYoutubeHandle(segment.slice(1)).trim();
    if (
      handle
      && handle.length <= 100
      && !/[\s/@?#\\]/u.test(handle)
    ) {
      return handle;
    }
  }
  return "";
}

export function findYoutubeChannelHandleForChannel(
  value: unknown,
  channelId: string,
) {
  const expectedChannelId = channelId.trim();
  if (!expectedChannelId) {
    return "";
  }

  const visited = new Set<unknown>();
  const visit = (candidate: unknown): string => {
    if (
      candidate === null
      || typeof candidate !== "object"
      || visited.has(candidate)
    ) {
      return "";
    }
    visited.add(candidate);

    if (Array.isArray(candidate)) {
      for (const item of candidate) {
        const handle = visit(item);
        if (handle) {
          return handle;
        }
      }
      return "";
    }
    if (!isRecord(candidate)) {
      return "";
    }

    const browseEndpoint = isRecord(candidate.browseEndpoint)
      ? candidate.browseEndpoint
      : null;
    if (
      browseEndpoint
      && String(browseEndpoint.browseId ?? "").trim() === expectedChannelId
    ) {
      const commandMetadata = isRecord(candidate.commandMetadata)
        ? candidate.commandMetadata
        : null;
      const webCommandMetadata = commandMetadata
        && isRecord(commandMetadata.webCommandMetadata)
        ? commandMetadata.webCommandMetadata
        : null;
      const handle = extractYoutubeChannelHandle(
        browseEndpoint.canonicalBaseUrl,
        webCommandMetadata?.url,
      );
      if (handle) {
        return handle;
      }
    }

    for (const nestedValue of Object.values(candidate)) {
      const handle = visit(nestedValue);
      if (handle) {
        return handle;
      }
    }
    return "";
  };

  return visit(value);
}

export function extractYoutubeJsonObject(
  source: string,
  variableName: string,
): Record<string, any> | null {
  let searchFrom = 0;

  while (searchFrom < source.length) {
    const nameIndex = source.indexOf(variableName, searchFrom);
    if (nameIndex < 0) {
      return null;
    }

    const objectStart = source.indexOf("{", nameIndex + variableName.length);
    if (objectStart < 0) {
      return null;
    }

    let depth = 0;
    let escaped = false;
    let inString = false;

    for (let index = objectStart; index < source.length; index += 1) {
      const character = source[index];

      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (character === "\\") {
          escaped = true;
        } else if (character === '"') {
          inString = false;
        }
        continue;
      }

      if (character === '"') {
        inString = true;
      } else if (character === "{") {
        depth += 1;
      } else if (character === "}") {
        depth -= 1;
        if (depth === 0) {
          try {
            const parsed = JSON.parse(source.slice(objectStart, index + 1));
            if (isRecord(parsed)) {
              return parsed;
            }
          } catch {
            break;
          }
        }
      }
    }

    searchFrom = nameIndex + variableName.length;
  }

  return null;
}

export function parseYoutubeCaptionJson(
  value: unknown,
): YoutubeTranscriptItem[] {
  if (!isRecord(value) || !Array.isArray(value.events)) {
    return [];
  }

  const items: YoutubeTranscriptItem[] = [];
  for (const event of value.events) {
    if (!isRecord(event) || !Array.isArray(event.segs)) {
      continue;
    }

    const text = normalizeCaptionText(
      event.segs
        .map((segment) => isRecord(segment) ? segment.utf8 : "")
        .join(""),
    );
    if (!text) {
      continue;
    }

    items.push({
      startMs: Math.max(0, Number(event.tStartMs) || 0),
      text,
    });
  }

  return items;
}

export function parseYoutubeTranscriptSegments(
  value: unknown,
): YoutubeTranscriptItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const items: YoutubeTranscriptItem[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !isRecord(entry.transcriptSegmentRenderer)) {
      continue;
    }
    const renderer = entry.transcriptSegmentRenderer;
    const snippet = isRecord(renderer.snippet) ? renderer.snippet : {};
    const runs = Array.isArray(snippet.runs) ? snippet.runs : [];
    const text = normalizeCaptionText(runs.map((run) => (
      isRecord(run) ? run.text : ""
    )).join(""));
    if (!text) {
      continue;
    }
    items.push({
      startMs: Math.max(0, Number(renderer.startMs) || 0),
      text,
    });
  }
  return items;
}

export function extractYoutubeConfigValue(source: string, key: string) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(
    `(?:"${escapedKey}"|${escapedKey})\\s*[:=]\\s*"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)"`,
  ));
  if (!match?.[1]) {
    return "";
  }
  try {
    return JSON.parse(`"${match[1]}"`);
  } catch {
    return match[1];
  }
}

function decodeXmlText(value: string) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_match, code: string) => (
      String.fromCodePoint(Number(code))
    ))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) => (
      String.fromCodePoint(Number.parseInt(code, 16))
    ))
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'");
}

export function parseYoutubeCaptionXml(
  source: string,
): YoutubeTranscriptItem[] {
  const items: YoutubeTranscriptItem[] = [];
  const textPattern = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;

  for (const match of source.matchAll(textPattern)) {
    const attributes = match[1] ?? "";
    const startMatch = attributes.match(/\bstart=["']([^"']+)["']/i);
    const text = normalizeCaptionText(decodeXmlText(match[2] ?? ""));
    if (!text) {
      continue;
    }

    items.push({
      startMs: Math.max(
        0,
        Math.round((Number.parseFloat(startMatch?.[1] ?? "0") || 0) * 1000),
      ),
      text,
    });
  }

  return items;
}

function millisecondsToTimestamp(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return hours > 0
    ? [hours, minutes, seconds]
        .map((part) => String(part).padStart(2, "0"))
        .join(":")
    : [minutes, seconds]
        .map((part) => String(part).padStart(2, "0"))
        .join(":");
}

export function formatYoutubeTranscriptItems(
  items: readonly YoutubeTranscriptItem[],
  includeTimestamps = true,
) {
  return items
    .map((item) => {
      const text = normalizeCaptionText(item.text);
      if (!text) {
        return "";
      }
      return includeTimestamps
        ? `(${millisecondsToTimestamp(item.startMs)}) ${text}`
        : text;
    })
    .filter(Boolean)
    .join("\n\n");
}

function yamlQuote(value: string) {
  return `"${value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "")
    .replace(/\n/g, "\\n")}"`;
}

export function buildYoutubeTranscriptMarkdown(
  input: YoutubeTranscriptMarkdownInput,
  settings: YoutubeTranscriptSettings = getDefaultYoutubeTranscriptSettings(),
) {
  return formatYoutubeTranscriptOutput(input, settings).trimEnd() + "\n";
}

export function formatYoutubeTranscriptOutput(
  { title, videoId, items, channel = "", date = "" }:
    YoutubeTranscriptMarkdownInput,
  settings: YoutubeTranscriptSettings = getDefaultYoutubeTranscriptSettings(),
) {
  const body = formatYoutubeTranscriptItems(items, settings.showTimestamps);
  const url = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const metadata = [
    ...(settings.showUrl ? [`url: ${yamlQuote(url)}`] : []),
    ...(settings.showDate && date.trim() ? [`date: ${yamlQuote(date.trim())}`] : []),
    ...(settings.showTitle ? [`title: ${yamlQuote(title.trim() || "YouTube Transcript")}`] : []),
    ...(settings.showChannel && channel.trim() ? [`channel: ${yamlQuote(channel.trim())}`] : []),
  ];
  const frontMatter = metadata.length ? ["---", ...metadata, "---"].join("\n") : "";
  const transcript = frontMatter ? `${frontMatter}\n\n${body}` : body;
  const prompt = selectedYoutubeTranscriptPrompt(settings);

  if (!prompt) {
    return transcript;
  }
  if (settings.promptPosition === "top") {
    return frontMatter
      ? `${frontMatter}\n\n${prompt}\n\n---\n\n${body}`
      : `${prompt}\n\n---\n\n${body}`;
  }
  return `${transcript}\n\n---\n\n${prompt}`;
}

export function normalizeYoutubeTranscriptUrl(value: unknown) {
  try {
    const url = new URL(String(value ?? ""), "https://www.youtube.com/");
    if (
      url.protocol !== "https:"
      || !(url.hostname === "www.youtube.com" || url.hostname === "youtube.com")
      || url.username
      || url.password
    ) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}
