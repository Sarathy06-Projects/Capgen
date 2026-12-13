import fs from "node:fs";
import type { WordTimestamp } from "../../src/lib/caption-engine/types";

export interface DeepgramTranscriptionResult {
  requestId: string | null;
  detectedLanguage: string;
  confidence: number;
  durationSeconds: number;
  words: WordTimestamp[];
}

export async function transcribeAudioWithDeepgram(params: {
  wavFilePath: string;
  language: string;
  autoDetectLanguage: boolean;
}): Promise<DeepgramTranscriptionResult> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    throw new Error(
      "DEEPGRAM_API_KEY is not configured in the worker environment."
    );
  }

  const query = new URLSearchParams({
    model: params.autoDetectLanguage
      ? "nova-3"
      : params.language === "ta"
        ? "nova-3-general"
        : "nova-2",
    smart_format: "true",
    punctuate: "true",
    diarize: "true",
    utterances: "true",
  });

  if (params.autoDetectLanguage) {
    query.set("language", "multi");
  } else if (params.language) {
    query.set("language", params.language);
  }

  const audioBuffer = await fs.promises.readFile(params.wavFilePath);

  const response = await fetch(
    `https://api.deepgram.com/v1/listen?${query.toString()}`,
    {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": "audio/wav",
      },
      body: audioBuffer,
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(
      `Deepgram API error (${response.status}): ${errText.slice(0, 300)}`
    );
  }

  const data = await response.json();
  const channel = data?.results?.channels?.[0];
  const alternative = channel?.alternatives?.[0];

  const rawWords: Array<{
    word?: string;
    punctuated_word?: string;
    start?: number;
    end?: number;
    confidence?: number;
    speaker?: number;
  }> = alternative?.words ?? [];

  const words: WordTimestamp[] = rawWords
    .map((w) => ({
      word: (w.punctuated_word || w.word || "").trim(),
      start: Number((w.start ?? 0).toFixed(3)),
      end: Number((w.end ?? (w.start ?? 0) + 0.1).toFixed(3)),
      confidence: Number((w.confidence ?? 1).toFixed(3)),
      speaker: typeof w.speaker === "number" ? w.speaker : null,
    }))
    .filter((w) => w.word.length > 0);

  return {
    requestId: data?.metadata?.request_id ?? null,
    detectedLanguage:
      alternative?.languages?.[0] ??
      channel?.detected_language ??
      (params.autoDetectLanguage ? "unknown" : params.language ?? "en"),
    confidence: Number((alternative?.confidence ?? 0).toFixed(3)),
    durationSeconds: Number((data?.metadata?.duration ?? 0).toFixed(2)),
    words,
  };
}
