import "server-only";
import { env } from "./env";

// ElevenLabs: narration (text to speech) and original music (Eleven Music).
// Official API, commercial use allowed on paid plans.

const BASE = "https://api.elevenlabs.io";

export class ElevenError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function call(path: string, init: RequestInit = {}) {
  if (!env.elevenKey) throw new ElevenError("ElevenLabs não configurada", 503);
  const r = await fetch(BASE + path, { ...init, headers: { "xi-api-key": env.elevenKey, "content-type": "application/json", ...(init.headers ?? {}) }, cache: "no-store" });
  if (!r.ok) {
    const body = await r.text().catch(() => "");
    let msg = `ElevenLabs respondeu ${r.status}`;
    try {
      const j = JSON.parse(body) as { detail?: { message?: string; status?: string } | string };
      const d = typeof j.detail === "string" ? j.detail : (j.detail?.message ?? j.detail?.status);
      if (d) msg = d;
    } catch {}
    throw new ElevenError(msg, r.status);
  }
  return r;
}

export type Voice = { id: string; name: string; description: string };

let voiceCache: { at: number; voices: Voice[] } | null = null;

export async function listVoices(): Promise<Voice[]> {
  if (voiceCache && Date.now() - voiceCache.at < 3600_000) return voiceCache.voices;
  const r = await call("/v2/voices?page_size=40&sort=name&sort_direction=asc&include_total_count=false");
  const j = (await r.json()) as { voices?: { voice_id: string; name: string; labels?: Record<string, string>; description?: string | null }[] };
  const voices = (j.voices ?? []).slice(0, 24).map((v) => ({
    id: v.voice_id,
    name: v.name.split(" - ")[0],
    description: [v.labels?.gender === "male" ? "masculina" : v.labels?.gender === "female" ? "feminina" : "", v.labels?.age, v.labels?.descriptive ?? v.labels?.description].filter(Boolean).join(", "),
  }));
  voiceCache = { at: Date.now(), voices };
  return voices;
}

/** Spoken hook, in the language of the text (multilingual model). */
export async function speak(text: string, voiceId: string): Promise<ArrayBuffer> {
  const r = await call(`/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: "POST",
    body: JSON.stringify({
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  });
  return r.arrayBuffer();
}

/** An original instrumental track. */
export async function compose(prompt: string, seconds: number): Promise<ArrayBuffer> {
  const r = await call(`/v1/music?output_format=mp3_44100_128`, {
    method: "POST",
    body: JSON.stringify({
      prompt: `${prompt}. Instrumental only, no vocals, background music for a short social video.`,
      music_length_ms: Math.round(Math.min(120, Math.max(5, seconds)) * 1000),
      model_id: "music_v2_5",
      force_instrumental: true,
    }),
  });
  return r.arrayBuffer();
}

/** Rough mp3 duration from its byte size at 128 kbps. */
export const mp3Seconds = (bytes: number) => bytes / 16000;
