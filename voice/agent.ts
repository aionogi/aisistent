import { fileURLToPath } from "node:url";
import { cli, defineAgent, type JobContext, ServerOptions, voice } from "@livekit/agents";
import * as anthropic from "@livekit/agents-plugin-anthropic";
import * as deepgram from "@livekit/agents-plugin-deepgram";
import * as soniox from "@livekit/agents-plugin-soniox";
import { finishCall, openCall } from "./lib/app-client.ts";
import { AzureTTS } from "./lib/azure-tts.ts";
import { type SttConfig, type WorkerConfig, workerConfig } from "./lib/config.ts";
import { callUsage, sessionIdFromRoom, Transcript } from "./lib/transcript.ts";

/**
 * aisistent's voice worker ("Probni poziv"). LiveKit dispatches it to a
 * test-call room when an owner or admin starts a call in the app. It opens
 * the call on the site, which answers with the firm's greeting and
 * instructions, then listens (Soniox or Deepgram, Serbian), answers with
 * Claude and speaks with an Azure Serbian voice. Audio is never recorded;
 * the text transcript and usage go back to the site when the call ends.
 */

const GOODBYE = "Vreme za probni poziv je isteklo. Hvala što ste isprobali asistenta, prijatno!";
/** Seconds before the limit at which the assistant says goodbye. */
const GOODBYE_LEAD_SECONDS = 10;

function speechToText(config: SttConfig) {
  if (config.provider === "deepgram") return new deepgram.STT({ apiKey: config.apiKey, model: config.model, language: "sr" });
  // Serbian only, with Soniox's own end-of-speech detection deciding when a turn ends.
  return new soniox.STT({ apiKey: config.apiKey, model: config.model, languageHints: ["sr"], languageHintsStrict: true, enableLanguageIdentification: false });
}

function loadConfig(): WorkerConfig {
  const { config, problems } = workerConfig();
  if (!config) throw new Error(`The voice worker is missing or has malformed settings: ${problems.join(", ")}. See voice/README.md.`);
  return config;
}

export default defineAgent({
  entry: async (ctx: JobContext) => {
    const config = loadConfig();
    const sessionId = sessionIdFromRoom(ctx.job.room?.name);
    if (!sessionId) {
      ctx.shutdown("not a test call");
      return;
    }
    const settings = await openCall(config, sessionId);
    if (!settings) {
      // Unknown, expired or already answered by another worker.
      ctx.shutdown("call unavailable");
      return;
    }

    await ctx.connect();
    const transcript = new Transcript();
    const session = new voice.AgentSession({
      stt: speechToText(config.stt),
      llm: new anthropic.LLM({ model: settings.model, apiKey: config.anthropicApiKey }),
      tts: new AzureTTS(config.azure),
      turnHandling: { turnDetection: "stt" },
    });

    session.on(voice.AgentSessionEventTypes.ConversationItemAdded, (event) => {
      if (event.item.type === "message") transcript.add(event.item.role, event.item.textContent);
    });

    let reported = false;
    const report = async () => {
      if (reported) return;
      reported = true;
      const stored = await finishCall(config, { sessionId, messages: transcript.messages(), usage: callUsage(session.usage.modelUsage) });
      if (!stored) console.error("The site did not store the finished test call.");
    };
    ctx.addShutdownCallback(report);
    // The caller left, or a provider failed: end the job, which reports the call.
    session.on(voice.AgentSessionEventTypes.Close, () => ctx.shutdown("session closed"));

    const limit = setTimeout(async () => {
      try {
        await session.say(GOODBYE, { allowInterruptions: false }).waitForPlayout();
      } catch {
        // The session is already closing.
      } finally {
        ctx.shutdown("time limit");
      }
    }, Math.max(settings.maxSeconds - GOODBYE_LEAD_SECONDS, 5) * 1000);
    ctx.addShutdownCallback(async () => clearTimeout(limit));
    // After the report: closing the room ends the call in the browser too
    // (time limit or a provider failure), and keeps no room open.
    ctx.addShutdownCallback(() => ctx.deleteRoom());

    await session.start({
      agent: new voice.Agent({ instructions: settings.instructions }),
      room: ctx.room,
      // Never record audio or the session in LiveKit's cloud.
      record: false,
    });
    session.say(settings.greeting, { allowInterruptions: false });
  },
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { config, problems } = workerConfig();
  if (!config) {
    console.error(`Missing or malformed settings: ${problems.join(", ")}. See voice/README.md.`);
    process.exit(1);
  }
  cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: config.agentName }));
}
