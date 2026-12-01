# Telephony for firms in Serbia: options and a proposal

Researched 2026-11-30 for M4 ("live calls"), after the user's decision to serve Serbia only for now. Web research only: no accounts were created and nothing was tested by phone. Vendor figures are their own claims, and prices change. Every item marked **verify** must be confirmed before money is spent.

## What a firm needs

A firm keeps its own phone number. When nobody answers, the call goes to the assistant, which speaks Serbian, answers from the firm's settings and knowledge base, and takes a request (name, phone, what they want) for the team, exactly as the chat does today. The conversation and the request then appear under "Razgovori".

## 1. Getting the call to us

**Conditional call forwarding.** The firm's phone forwards unanswered calls to a number we own.
- Telekom Srbija (mts) documents the code `**61*<broj>#` ("when you do not answer", after about 15 seconds), `##61#` to turn it off and `*#61#` to check it ([mts](https://mts.rs/Privatni/Mobilna/Usluge/Dodatne-usluge); the same code for fixed lines, [mts poslovni](https://mtsdoo.com/poslovni/usluge/dolazni-pozivi/)).
- The codes for Yettel and A1 Serbia were not confirmed (**verify**; `**61*` is the GSM standard).
- The forwarded leg is normally billed to the firm at its own tariff (**verify** with each operator).

**A Serbian number for us (+381).**

| Source | What was found |
| --- | --- |
| Twilio | No voice-enabled Serbian numbers ([Twilio Serbia SIP pricing](https://www.twilio.com/en-us/sip-trunking/pricing/rs)); SMS two-way unsupported ([guidelines](https://www.twilio.com/en-us/guidelines/rs/sms)). Not usable for Serbian numbers. |
| Telnyx | Serbian local numbers, business use only, proof of a Serbian address no older than 3 months ([requirements](https://support.telnyx.com/en/articles/5467021-serbia-did-requirements)). Listed at $25 a month ([Telnyx Serbia](https://telnyx.com/phone-numbers/serbia)); inbound per-minute rate not found (**verify**). Works as a SIP trunk. |
| Zadarma | Belgrade 011 numbers at $8 a month, metered tariff $0.03 a minute inbound ([Zadarma Belgrade](https://zadarma.com/en/tariffs/numbers/serbia/belgrade-metered/)). |
| DIDWW, others | Serbian local numbers on SIP ([DIDWW](https://www.didww.com/phone-numbers/local-numbers/Serbia/Local)); prices not found. |
| Domestic operators (mts, Yettel, A1) | Business SIP trunks exist, need a registered company in Serbia; terms not researched (**verify**). Likely the best long-term quality and price. |

Numbers are administered by RATEL ([Wikipedia](https://en.wikipedia.org/wiki/Telephone_numbers_in_Serbia)). Every option above needs business documents, so the company's registration status decides how fast a number can be had.

## 2. Serbian speech

**Speech to text, in real time:**
- **Deepgram:** advertises Serbian with `language=sr` and sub-300 ms streaming for voice agents ([Deepgram Serbian](https://deepgram.com/product/speech-to-text/serbian)).
- **Soniox:** Serbian over a real-time WebSocket API, at $0.12 per hour in real time ([Soniox Serbian](https://soniox.com/speech-to-text/serbian)). Its own comparison ranks Azure, Deepgram, Google and ElevenLabs on Serbian ([comparison](https://soniox.com/compare-stt/soniox-vs-elevenlabs/serbian)); that is a vendor's test, indicative only.
- **Azure Speech:** lists sr-RS ([language support](https://learn.microsoft.com/azure/ai-services/speech-service/language-support?tabs=stt)); real-time speech-to-text for sr-RS is to **verify** in the speech-to-text table.

**Text to speech:**
- **Azure Speech:** sr-RS neural voices "Sophie" (female) and "Nicholas" (male) ([Microsoft blog](https://techcommunity.microsoft.com/t5/azure-ai-blog/azure-cognitive-services-releases-new-languages-and-voices-for/ba-p/3177458)). This is the only confirmed Serbian (ekavian) choice from a major provider; the current voice names are to **verify** with the voice list API.
- **ElevenLabs:** its low-latency models used for agents (Flash v2.5, Turbo v2.5, 32 languages) list Croatian, not Serbian ([languages](https://elevenlabs.io/docs/help-center/other/what-languages-do-you-support), [Agents languages](https://help.elevenlabs.io/hc/en-us/articles/29298127196945-Which-languages-can-I-use-with-ElevenLabs-Agents-formerly-Conversational-AI)). A Croatian voice would speak with a Croatian accent and vocabulary, which Serbian callers notice.
- **Google:** an sr-RS standard voice appears in third-party lists only (**verify**).

## 3. Running the conversation

| Option | How | Fit |
| --- | --- | --- |
| **LiveKit Agents (self-run, open source)** | A worker receives the call through a SIP inbound trunk and dispatch rule ([LiveKit telephony](https://docs.livekit.io/telephony/)). It joins speech-to-text, the language model and text-to-speech. There is an official Anthropic plugin for Python and Node.js ([plugin](https://docs.livekit.io/agents/models/llm/plugins/anthropic/), [Node](https://docs.livekit.io/reference/agents-js/modules/plugins_agents_plugin_anthropic.html)). | Our own instructions, tones, guards and request capture carry over unchanged; any Serbian STT/TTS can be plugged in; the worker must run outside Vercel (LiveKit Cloud or a server in the EU). Most work, most control. |
| **Vapi / Retell** | Hosted platforms: about $0.05 a minute (Vapi hosting) or $0.055 and up (Retell), plus speech, model and telephony ([third-party comparison](https://apptycoons.com/tools/ai-voice-agent-pricing), [another](https://aliteq.com/ai-voice-agent-cost-per-minute-2026)). | Fast to try; Serbian STT/TTS support and Claude as the model are to **verify** per vendor. |
| **ElevenLabs Agents** | Hosted, $0.08 a minute plus the model and telephony ([pricing summary](https://www.stork.ai/blog/elevenlabs-agents-pricing-2026)); Twilio number or SIP trunk. | Serbian voice not confirmed (Croatian only, see above). |
| **Telnyx Voice AI** | $0.05 a minute for orchestration and hosted speech; Anthropic models billed at list rates on the same invoice ([Telnyx pricing](https://telnyx.com/pricing/voice-ai-agents)). | Number and agent from one vendor; Serbian speech support to **verify**. |

Every option sends the caller's voice or text to services outside Serbia (mostly the US), as the chat already does with Anthropic. Risk R23 applies, now framed under Serbian data protection law.

## 4. Cost per minute (rough)

For the self-run option, Soniox's $0.12 per hour is about $0.002 a minute for speech-to-text. Claude Haiku 5.5 for a few short turns a minute costs well under a cent. Azure text-to-speech prices are per character (**verify**). A number with inbound minutes costs from $0.03 a minute (Zadarma metered), plus the monthly fee. A rough total is **$0.04–0.10 a minute**, before LiveKit Cloud or server costs. Hosted platforms add their $0.05–0.08 a minute on top of speech, model and telephony. Third-party European benchmarks for AI call handling are €0.15–0.50 a minute ([CloudTalk](https://www.cloudtalk.io/sk/blog/kolko-stoji-sluzba-telefonovania-s-ai/)).

## 5. Legal points for a lawyer (not legal advice)

- **Recording:** Serbia's data protection authority treats call recording as allowed only in exceptional, well-defined cases. Consent must be free, specific, informed and unambiguous ([summary](https://www.politika.rs/sr/clanak/215753/Ko-sme-da-snima-telefonske-razgovore)). Unauthorized recording can also be a criminal offence. Proposal: no audio recording; keep only the written transcript and the request, which the caller is told about at the start.
- **AI disclosure:** the greeting already says that an AI answers; keep it for calls.
- **Transfer to the US:** speech and model providers process abroad (R23).

## Proposal

1. **Self-run with LiveKit Agents in Node.js**, so the chat's instructions, tones, reply guards and request capture carry over unchanged.
   - Speech: **Soniox or Deepgram** (Serbian, real time), compared on real Serbian calls; text-to-speech: **Azure sr-RS**.
   - Model: **Claude Haiku 5.5** (latency matters most).
   - Records: written by a new ingestion path that is granted `app.record_conversation`, with channel `call`, the firm's retention and the existing request table.
2. **A Serbian number on a SIP trunk:** Telnyx or Zadarma to start, a domestic operator once the company is registered. The firm sets `**61*<our number>#`; each firm gets its own number, or one number with a firm code.
3. **A prototype before any firm:** the owner calls the number. We measure response time (target under about 1.5 s per turn), understanding of Serbian (names, numbers, dates) and voice quality, then decide whether self-run stays the choice or a hosted platform is simpler.

## Decisions for the user

- **The company:** is it registered in Serbia? Numbers and domestic SIP trunks need it.
- **Self-run (LiveKit) or a hosted platform** for the first prototype?
- **Accounts the user would create** (never shared in chat): LiveKit Cloud, a number provider, Soniox or Deepgram, and Azure Speech in an EU region.
