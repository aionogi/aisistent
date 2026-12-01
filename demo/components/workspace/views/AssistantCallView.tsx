"use client";

import Link from "next/link";
import { ArrowLeft, Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import { Room, RoomEvent, Track, type Participant, type RemoteTrack } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import type { TestCallStart } from "../../../app/(platform)/org/[organizationId]/(shell)/assistant/call/actions";
import { useDraft } from "../DraftProvider";
import { Notice } from "../FormControls";
import { PageHeader } from "../PageParts";
import { useWorkspaceEnvironment, workspacePath } from "../WorkspaceEnvironment";
import styles from "../pages.module.css";
import call from "../call.module.css";

type Phase = "idle" | "connecting" | "waiting" | "live" | "ended";
type Speaker = "assistant" | "you" | null;

/** How long to wait for the assistant to join before giving up. */
const JOIN_TIMEOUT_MS = 20_000;
const NO_ANSWER = "Asistent se nije javio. Glasovni server možda nije pokrenut ili podešen. Pokušajte ponovo za minut.";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * A voice conversation with the organization's assistant from the browser.
 * The microphone audio goes to LiveKit, where the voice worker answers with
 * speech; the transcript appears under Razgovori as "Probni poziv". Owners
 * and admins only; the server enforces the same and limits the length.
 */
export default function AssistantCallView({ enabled, start }: { enabled: boolean; start: () => Promise<TestCallStart> }) {
  const { draft, readOnly } = useDraft();
  const environment = useWorkspaceEnvironment();
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState<Speaker>(null);
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLDivElement>(null);
  const limitRef = useRef(300);
  // Whether the assistant was heard, and whether the caller hung up, to explain a call that ends unanswered.
  const spokeRef = useRef(false);
  const hungUpRef = useRef(false);
  const assistantName = draft.assistant.name.trim() || "Asistent";
  const canCall = enabled && !readOnly;

  useEffect(() => () => { void roomRef.current?.disconnect(); }, []);

  useEffect(() => {
    if (phase !== "live" && phase !== "waiting") return;
    const timer = window.setInterval(() => {
      setSeconds((value) => {
        // The worker ends the call at the limit; this is a fallback if it does not.
        if (value + 1 >= limitRef.current + 15) void roomRef.current?.disconnect();
        return value + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  async function begin() {
    setError(null);
    setSeconds(0);
    setPhase("connecting");
    let result: TestCallStart;
    try {
      result = await start();
    } catch {
      result = { status: "error", message: "Veza sa serverom nije uspela. Pokušajte ponovo." };
    }
    if (result.status === "error") {
      setError(result.message);
      setPhase("idle");
      return;
    }
    limitRef.current = result.maxSeconds;
    spokeRef.current = false;
    hungUpRef.current = false;
    const room = new Room();
    roomRef.current = room;
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind !== Track.Kind.Audio) return;
      const element = track.attach();
      audioRef.current?.appendChild(element);
      setPhase("live");
    });
    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
      track.detach().forEach((element) => element.remove());
    });
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
      if (speakers.some((participant) => !participant.isLocal)) {
        spokeRef.current = true;
        setSpeaker("assistant");
      }
      else if (speakers.some((participant) => participant.isLocal)) setSpeaker("you");
      else setSpeaker(null);
    });
    room.on(RoomEvent.ParticipantDisconnected, () => {
      // The assistant left (time limit or a failure): end the call here too.
      if (room.remoteParticipants.size === 0) void room.disconnect();
    });
    room.on(RoomEvent.Disconnected, () => {
      if (!spokeRef.current && !hungUpRef.current) setError(NO_ANSWER);
      setPhase("ended");
      setSpeaker(null);
      roomRef.current = null;
    });
    try {
      await room.connect(result.serverUrl, result.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      setPhase((current) => (current === "connecting" ? "waiting" : current));
      window.setTimeout(() => {
        if (roomRef.current === room && room.remoteParticipants.size === 0) void room.disconnect();
      }, JOIN_TIMEOUT_MS);
    } catch (cause) {
      await room.disconnect();
      const denied = cause instanceof Error && /permission|notallowed/i.test(`${cause.name} ${cause.message}`);
      setError(denied ? "Browser nije dozvolio mikrofon. Dozvolite mikrofon za ovu stranicu i pokušajte ponovo." : "Povezivanje nije uspelo. Pokušajte ponovo.");
      setPhase("idle");
    }
  }

  function hangUp() {
    hungUpRef.current = true;
    void roomRef.current?.disconnect();
  }

  async function toggleMute() {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.setMicrophoneEnabled(muted);
    setMuted(!muted);
  }

  const status = phase === "connecting" ? "Povezujem…"
    : phase === "waiting" ? `Čekam da se ${assistantName} javi…`
      : phase === "live" ? (speaker === "assistant" ? `${assistantName} govori` : speaker === "you" ? "Vi govorite" : "Slušam")
        : phase === "ended" ? "Poziv je završen."
          : "Spremno za poziv.";

  return (
    <>
      <PageHeader
        title="Probni poziv"
        badge="AI asistent"
        description="Razgovarajte sa asistentom glasom, kao da ste klijent koji zove. Asistent odgovara na srpskom, iz podešavanja i baze znanja vaše firme."
        actions={<Link href={workspacePath(environment, "assistant")} className={styles.secondaryAction}><ArrowLeft size={15} aria-hidden="true" />Podešavanje asistenta</Link>}
      />

      {!enabled && (
        <Notice tone="info" title="Probni poziv još nije uključen">
          Uključuje se kada se na serveru povežu glasovni servisi. Do tada možete da isprobate asistenta u pisanom probnom razgovoru.
        </Notice>
      )}
      {enabled && readOnly && (
        <Notice tone="info" title="Samo za vlasnika i administratore">
          Probni poziv troši plaćene glasovne i AI servise, pa ga koriste vlasnik i administratori firme.
        </Notice>
      )}

      {canCall && (
        <section className={call.panel} aria-labelledby="test-call-title">
          <span className={`${call.avatar} ${phase === "live" && speaker === "assistant" ? call.speaking : ""}`} aria-hidden="true">{assistantName.charAt(0).toUpperCase()}</span>
          <h2 id="test-call-title">{assistantName}</h2>
          <p className={call.status} role="status" aria-live="polite">{status}</p>
          {(phase === "live" || phase === "waiting") && <p className={call.timer} aria-label={`Trajanje ${clock(seconds)}`}>{clock(seconds)}</p>}

          {error && <div role="alert" className={call.notice}><Notice tone="warning">{error}</Notice></div>}

          <div className={call.controls}>
            {phase === "idle" || phase === "ended" ? (
              <button type="button" className={call.callButton} onClick={begin}>
                <Phone size={18} aria-hidden="true" />{phase === "ended" ? "Pozovi ponovo" : "Započni probni poziv"}
              </button>
            ) : (
              <>
                <button type="button" className={styles.secondaryAction} onClick={toggleMute} disabled={phase === "connecting"} aria-pressed={muted}>
                  {muted ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}{muted ? "Uključi mikrofon" : "Isključi mikrofon"}
                </button>
                <button type="button" className={call.endButton} onClick={hangUp} disabled={phase === "connecting"}>
                  <PhoneOff size={18} aria-hidden="true" />Završi poziv
                </button>
              </>
            )}
          </div>

          <p className={call.hint}>
            Browser će tražiti dozvolu za mikrofon. Poziv traje najviše {Math.round(limitRef.current / 60)} minuta. Zvuk se ne snima; pisani zapis se pojavi u <Link href={workspacePath(environment, "conversations")}>Razgovorima</Link> kao „Probni poziv“. Ako u razgovoru ostavite ime i broj, nastaje i zahtev za tim.
          </p>
          <div ref={audioRef} className={call.audio} aria-hidden="true" />
        </section>
      )}
    </>
  );
}
