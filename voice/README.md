# aisistent voice worker

The voice part of the "Probni poziv" (test call): a [LiveKit Agents](https://docs.livekit.io/agents/) worker in Node.js. When an owner or admin starts a test call in the app, LiveKit Cloud sends the call to this worker. The worker:

1. opens the call on the aisistent site, which sends the firm's greeting and instructions;
2. hears the caller with Soniox (or Deepgram) in Serbian;
3. answers with Claude (the same model as the site's assistant);
4. speaks with Azure's Serbian voice;
5. when the call ends, sends the text transcript and usage to the site, and closes the room.

Audio is never recorded. The worker has no database access and holds no customer data after a call. Setup, accounts and the emergency stop are in the runbook, section "Voice test call (LiveKit)" (`docs/operations/RUNBOOK.md`).

## Run it on your computer

Needs Node.js 22.18 or newer (24 recommended, as for the site). In PowerShell use `npm.cmd` if `npm` is blocked.

```bash
cd voice
npm ci
```

Copy `.env.example` to `.env.local` and fill in each value from the accounts. `.env.local` is never committed; never paste its values into a chat.

```bash
npm run check
```

`check` confirms that every value is present, that the site accepts `VOICE_AGENT_SECRET` and has the test call on, and that the Azure key and region offer the chosen voice. It prints names, never values.

```bash
npm start
```

Leave it running while you test. It registers with LiveKit as `aisistent-voice` and answers every test call started in the app; stop it with Ctrl+C. At the default log level the logs show the call's steps and provider errors, not the conversation. `--log-level debug` also prints what the caller said, so use it only with test calls.

## Settings (`.env.local`)

| Variable | Meaning |
| --- | --- |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | The LiveKit Cloud project; the same three values as in Vercel |
| `AISISTENT_URL` | The site, e.g. `https://aisistent-jsxx.vercel.app` |
| `VOICE_AGENT_SECRET` | The same value as in Vercel (64 random characters) |
| `VOICE_AGENT_NAME` | Optional, default `aisistent-voice`; must match Vercel's if changed |
| `ANTHROPIC_API_KEY` | The same key the site's assistant uses |
| `STT_PROVIDER` | `soniox` (default) or `deepgram` |
| `SONIOX_API_KEY`, `SONIOX_MODEL` | Soniox key; the model defaults to `stt-rt-v4` |
| `DEEPGRAM_API_KEY`, `DEEPGRAM_MODEL` | Only with `STT_PROVIDER=deepgram`; the model defaults to `nova-3` |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | The Azure Speech resource's key and region (e.g. `westeurope`) |
| `AZURE_SPEECH_VOICE` | Optional, default `sr-Latn-RS-SophieNeural` (female, Latin script); `sr-Latn-RS-NicholasNeural` is male |

## Code

- `agent.ts`: the LiveKit agent (session, greeting, time limit, report at the end).
- `lib/app-client.ts`: the two requests to the site, with the secret and no redirects.
- `lib/azure-tts.ts`: Azure text-to-speech over its REST API (the LiveKit Azure plugin only does speech-to-text).
- `lib/transcript.ts`: the transcript and usage totals sent to the site.
- `lib/config.ts`: settings, checked at start.

Checks: `npm run typecheck` and `npm test` (no accounts needed). Dependencies are pinned exactly and were at least two weeks old when chosen (2026-12-01, installed with `npm install --before=2026-11-16`); update them deliberately.

## Not yet

- A real phone number (SIP into LiveKit) needs a registered company and a number provider: step 2 in `docs/research/telephony-serbia.md`.
- Running the worker on a server instead of a personal computer (LiveKit Cloud's agent hosting or a small server in the EU).
- Turn detection uses Soniox's end-of-speech signal; LiveKit's own turn-detector model may not cover Serbian. Tune after real calls.
