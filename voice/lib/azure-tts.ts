import { APIConnectionError, type APIConnectOptions, APIStatusError, AudioByteStream, shortuuid, tts } from "@livekit/agents";
import type { AudioFrame } from "@livekit/rtc-node";
import { type AzureConfig, voiceLocale } from "./config.ts";

/**
 * Azure Speech text-to-speech for LiveKit Agents, through Azure's REST API:
 * one request per sentence (the framework splits replies into sentences for
 * a non-streaming TTS), raw 24 kHz 16-bit mono PCM back. Written here
 * because the LiveKit Azure plugin offers only speech-to-text.
 */

const SAMPLE_RATE = 24_000;
const CHANNELS = 1;
const OUTPUT_FORMAT = "raw-24khz-16bit-mono-pcm";

const XML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

/** The SSML document for one piece of text; the text is escaped, never read as markup. */
export function ssml(text: string, voice: string): string {
  const escaped = text.replace(/[&<>"']/g, (character) => XML_ESCAPES[character]);
  return `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${voiceLocale(voice)}'><voice name='${voice}'>${escaped}</voice></speak>`;
}

export const azureEndpoint = (region: string): string => `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;

type Fetch = typeof fetch;

export class AzureTTS extends tts.TTS {
  label = "aisistent.AzureTTS";
  readonly #config: AzureConfig;
  readonly #fetch: Fetch;
  readonly #closed = new AbortController();

  constructor(config: AzureConfig, fetchImpl: Fetch = fetch) {
    super(SAMPLE_RATE, CHANNELS, { streaming: false });
    this.#config = config;
    this.#fetch = fetchImpl;
  }

  get model(): string {
    return this.#config.voice;
  }

  get provider(): string {
    return "azure";
  }

  synthesize(text: string, connOptions?: APIConnectOptions, abortSignal?: AbortSignal): AzureChunkedStream {
    const signal = abortSignal ? AbortSignal.any([abortSignal, this.#closed.signal]) : this.#closed.signal;
    const request = (attemptSignal: AbortSignal) => this.#fetch(azureEndpoint(this.#config.region), {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": this.#config.key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
        "User-Agent": "aisistent-voice",
      },
      body: ssml(text, this.#config.voice),
      redirect: "error",
      signal: attemptSignal,
    });
    return new AzureChunkedStream(this, text, request, connOptions, signal);
  }

  stream(): tts.SynthesizeStream {
    throw new Error("Azure TTS here is not streaming; the framework wraps it.");
  }

  async close(): Promise<void> {
    this.#closed.abort();
  }
}

export class AzureChunkedStream extends tts.ChunkedStream {
  label = "aisistent.AzureChunkedStream";
  readonly #request: (signal: AbortSignal) => Promise<Response>;

  constructor(owner: AzureTTS, text: string, request: (signal: AbortSignal) => Promise<Response>, connOptions?: APIConnectOptions, abortSignal?: AbortSignal) {
    super(text, owner, connOptions, abortSignal);
    this.#request = request;
  }

  protected async run(): Promise<void> {
    const requestId = shortuuid();
    try {
      let response: Response;
      try {
        response = await this.#request(this.abortController.signal);
      } catch (cause) {
        if (cause instanceof Error && cause.name === "AbortError") return;
        throw new APIConnectionError({ message: "Azure TTS could not be reached." });
      }
      if (!response.ok) {
        await response.body?.cancel();
        // Never include the response body: it may echo request details.
        throw new APIStatusError({ message: `Azure TTS answered HTTP ${response.status}.`, options: { statusCode: response.status } });
      }
      const audio = await response.arrayBuffer();
      const bytes = new AudioByteStream(SAMPLE_RATE, CHANNELS);
      const frames = [...bytes.write(audio), ...bytes.flush()];
      let last: AudioFrame | undefined;
      for (const frame of frames) {
        if (last) this.queue.put({ requestId, segmentId: requestId, frame: last, final: false });
        last = frame;
      }
      if (last) this.queue.put({ requestId, segmentId: requestId, frame: last, final: true });
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      throw cause;
    } finally {
      this.queue.close();
    }
  }
}
