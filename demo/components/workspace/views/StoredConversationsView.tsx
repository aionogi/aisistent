"use client";

import Link from "next/link";
import { Check, ClipboardList, FlaskConical, Globe, MessageSquare, Phone, PhoneCall, RotateCcw, Search, SearchX, Trash2, type LucideIcon } from "lucide-react";
import { useState, useTransition } from "react";
import type { ConversationActionResult } from "../../../app/(platform)/org/[organizationId]/(shell)/conversations/actions";
import { REQUEST_KINDS, type CustomerRequest } from "../../../lib/assistant/requests";
import type { ConversationChannel, ConversationOutcome, ConversationSpeaker } from "../../../lib/db/conversations";
import ConfirmDialog from "../ConfirmDialog";
import { useDraft } from "../DraftProvider";
import { Notice } from "../FormControls";
import { EmptyState, PageHeader } from "../PageParts";
import styles from "../pages.module.css";

/** A request for the team taken from the conversation (lib/assistant/requests.ts). */
export type RequestRow = {
  id: string;
  kind: CustomerRequest["kind"];
  customerName: string;
  customerPhone: string;
  details: string;
  preferredTime: string | null;
  status: "open" | "done";
};

export type ConversationRow = {
  id: string;
  request?: RequestRow | null;
  channel: ConversationChannel;
  outcome: ConversationOutcome;
  customerName: string | null;
  customerContact: string | null;
  summary: string | null;
  startedAt: string;
  endedAt: string | null;
};

export const OUTCOMES: Record<ConversationOutcome, { label: string; pending: boolean }> = {
  booked: { label: "Zakazan termin", pending: false },
  answered: { label: "Odgovoreno", pending: false },
  handoff: { label: "Za vaš tim", pending: true },
  unanswered: { label: "Bez odgovora", pending: true },
};

// The same zone as the server render, so times do not change on hydration.
export const timeFormat = new Intl.DateTimeFormat("sr-Latn-RS", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Belgrade" });

export const CHANNELS: Record<ConversationChannel, { label: string; icon: LucideIcon }> = {
  call: { label: "Poziv", icon: Phone },
  message: { label: "Poruka", icon: MessageSquare },
  test: { label: "Probni razgovor", icon: FlaskConical },
  web: { label: "Chat sa sajta", icon: Globe },
  test_call: { label: "Probni poziv", icon: PhoneCall },
};

export const displayName = (row: Pick<ConversationRow, "channel" | "customerName" | "customerContact">) =>
  row.customerName ?? row.customerContact ?? (row.channel === "test" ? "Probni razgovor" : row.channel === "test_call" ? "Probni poziv" : row.channel === "web" ? "Posetilac sajta" : "Nepoznat klijent");
// Letters only, so a phone number shown in place of a name gives "?" rather than "+6".
export const initials = (name: string) => name.split(/\s+/).filter((part) => /^\p{L}/u.test(part)).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("") || "?";
function duration(row: ConversationRow): string | null {
  // A written chat's length in seconds says nothing useful.
  if (!row.endedAt || row.channel === "test" || row.channel === "web") return null;
  const seconds = Math.max(0, Math.round((Date.parse(row.endedAt) - Date.parse(row.startedAt)) / 1000));
  return seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
}

/** The list's label: a request's state when there is one, otherwise the conversation's outcome. */
export function rowStatus(row: Pick<ConversationRow, "outcome" | "request">): { label: string; pending: boolean } {
  if (row.request) return row.request.status === "open" ? { label: "Otvoren zahtev", pending: true } : { label: "Zahtev rešen", pending: false };
  return OUTCOMES[row.outcome];
}

function RequestCard({ request, update }: { request: RequestRow; update: (requestId: string, status: "open" | "done") => Promise<ConversationActionResult> }) {
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const open = request.status === "open";
  function toggle() {
    setError(null);
    startSaving(async () => {
      const result = await update(request.id, open ? "done" : "open");
      if (result.error) setError(result.error);
    });
  }
  return (
    <section className={`${styles.requestCard} ${open ? styles.requestOpen : ""}`} aria-labelledby="request-title">
      <div className={styles.requestHeader}>
        <h3 id="request-title"><ClipboardList size={16} aria-hidden="true" />Zahtev za tim · {REQUEST_KINDS[request.kind]}</h3>
        <span className={`${styles.chip} ${open ? styles.chipPending : ""}`}>{open ? "Otvoren" : "Rešen"}</span>
      </div>
      <dl className={styles.requestFields}>
        <div><dt>Ime</dt><dd>{request.customerName}</dd></div>
        <div><dt>Telefon</dt><dd><a href={`tel:${request.customerPhone.replace(/[^\d+]/g, "")}`}>{request.customerPhone}</a></dd></div>
        <div className={styles.requestWide}><dt>Šta traži</dt><dd>{request.details}</dd></div>
        {request.preferredTime && <div><dt>Željeno vreme</dt><dd>{request.preferredTime}</dd></div>}
      </dl>
      {error && <div role="alert"><Notice tone="warning">{error}</Notice></div>}
      <button type="button" className={styles.secondaryAction} onClick={toggle} disabled={saving}>
        {open ? <Check size={15} aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}{saving ? "Čuvam…" : open ? "Označi kao rešeno" : "Vrati u otvorene"}
      </button>
    </section>
  );
}

function ChannelIcon({ channel }: { channel: ConversationChannel }) {
  const Icon = CHANNELS[channel].icon;
  return <Icon size={12} aria-hidden="true" />;
}

/** Conversations the assistant recorded for this organization, with transcripts and deletion for owners and admins. */
export default function StoredConversationsView({ conversations, selectedId, messages, retentionDays, basePath, canDelete, remove, onlyOpenRequests = false, setRequestStatus }: {
  conversations: ConversationRow[];
  selectedId: string;
  messages: Array<{ speaker: ConversationSpeaker; body: string }>;
  retentionDays: number;
  basePath: string;
  canDelete: boolean;
  remove: (conversationId: string) => Promise<ConversationActionResult>;
  /** Start with only conversations whose request is still open (`?filter=open`). */
  onlyOpenRequests?: boolean;
  setRequestStatus: (requestId: string, status: "open" | "done") => Promise<ConversationActionResult>;
}) {
  const { draft } = useDraft();
  const [query, setQuery] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(onlyOpenRequests);
  const openCount = conversations.filter((row) => row.request?.status === "open").length;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDeleting] = useTransition();

  const normalized = query.trim().toLocaleLowerCase("sr-Latn");
  const visible = conversations.filter((row) => (!onlyOpen || row.request?.status === "open")
    && (!normalized || `${displayName(row)} ${row.summary ?? ""} ${row.request?.details ?? ""}`.toLocaleLowerCase("sr-Latn").includes(normalized)));
  const selected = conversations.find((row) => row.id === selectedId);
  const assistantName = draft.assistant.name.trim() || "Asistent";

  function deleteSelected() {
    if (!selected) return;
    setError(null);
    startDeleting(async () => {
      const result = await remove(selected.id);
      if (result.error) setError(result.error);
    });
  }

  return (
    <>
      <PageHeader title="Razgovori" badge="Podaci firme" description={`Razgovori koje je asistent sačuvao za vašu firmu. Čuvaju se ${retentionDays} dana, zatim se brišu.`} />

      <div className={styles.toolbar}>
        <div className={styles.searchField}>
          <Search size={16} aria-hidden="true" />
          <label htmlFor="conversation-search" className="visually-hidden">Pretraži razgovore</label>
          <input id="conversation-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pretraži po imenu ili sažetku" autoComplete="off" />
        </div>
        <button type="button" className={`${styles.secondaryAction} ${onlyOpen ? styles.filterActive : ""}`} aria-pressed={onlyOpen} onClick={() => setOnlyOpen((value) => !value)}>
          <ClipboardList size={15} aria-hidden="true" />Otvoreni zahtevi ({openCount})
        </button>
        <span className={styles.toolbarMeta}>{conversations.length === 1 ? "1 razgovor" : `Razgovora: ${conversations.length}`}</span>
      </div>

      {visible.length === 0 ? (
        onlyOpen && !normalized ? (
          <EmptyState icon={Check} title="Nema otvorenih zahteva" actions={<button type="button" className={styles.secondaryAction} onClick={() => setOnlyOpen(false)}>Prikaži sve razgovore</button>}>
            Kada klijent ostavi ime i broj telefona, asistent zabeleži zahtev za vaš tim i on se pojavi ovde.
          </EmptyState>
        ) : (
          <EmptyState icon={SearchX} title="Nema razgovora za ovu pretragu" actions={<button type="button" className={styles.secondaryAction} onClick={() => { setQuery(""); setOnlyOpen(false); }}>Poništi pretragu</button>}>
            Pokušajte sa drugim imenom ili rečju iz sažetka.
          </EmptyState>
        )
      ) : (
        <div className={styles.conversationLayout}>
          <ul className={styles.conversationList} aria-label="Sačuvani razgovori">
            {visible.map((row) => {
              const active = row.id === selected?.id;
              const outcome = rowStatus(row);
              return (
                <li key={row.id}>
                  <Link href={`${basePath}?c=${row.id}`} scroll={false} className={`${styles.conversationRow} ${active ? styles.selectedRow : ""}`} aria-current={active ? "true" : undefined}>
                    <span className={styles.initials} aria-hidden="true">{initials(displayName(row))}</span>
                    <span className={styles.compactPerson}>
                      <strong>{displayName(row)}</strong>
                      <span><ChannelIcon channel={row.channel} />{CHANNELS[row.channel].label}{duration(row) ? ` · ${duration(row)}` : ""}</span>
                    </span>
                    <span className={styles.rowMeta}>
                      <span className={`${styles.chip} ${outcome.pending ? styles.chipPending : ""}`}>{outcome.label}</span>
                      <span className={styles.time}>{timeFormat.format(new Date(row.startedAt))}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {selected && (
            <section id="conversation-detail" className={styles.conversationDetail} aria-labelledby="conversation-detail-title">
              <div className={styles.detailHeader}>
                <div>
                  <h2 id="conversation-detail-title">{displayName(selected)}</h2>
                  <span>{CHANNELS[selected.channel].label} · {timeFormat.format(new Date(selected.startedAt))}{duration(selected) ? ` · ${duration(selected)}` : ""}{selected.customerContact && selected.customerName ? ` · ${selected.customerContact}` : ""}</span>
                </div>
                <span className={`${styles.chip} ${rowStatus(selected).pending ? styles.chipPending : ""}`}>{rowStatus(selected).label}</span>
              </div>
              {selected.request && <RequestCard key={selected.request.id} request={selected.request} update={setRequestStatus} />}
              {selected.summary && (
                <div className={styles.summaryBox}>
                  <strong>Sažetak</strong>
                  <p>{selected.summary}</p>
                </div>
              )}
              {messages.length > 0 ? (
                <ol className={styles.transcript} aria-label="Tok razgovora">
                  {messages.map((message, index) => (
                    <li key={index} className={`${styles.bubble} ${message.speaker === "customer" ? styles.callerBubble : styles.assistantBubble}`}>
                      <span className={styles.bubbleSpeaker}>{message.speaker === "assistant" ? assistantName : message.speaker === "team" ? "Vaš tim" : selected.channel === "test" || selected.channel === "test_call" ? "Vi" : displayName(selected)}</span>
                      <p>{message.body}</p>
                    </li>
                  ))}
                </ol>
              ) : <p className={styles.previewNote}>Za ovaj razgovor nije sačuvan zapis toka.</p>}
              {error && <div role="alert"><Notice tone="warning">{error}</Notice></div>}
              {canDelete && (
                <div className={styles.inlineButtons}>
                  <button type="button" className={styles.secondaryAction} onClick={() => setConfirmDelete(true)} disabled={deleting}>
                    <Trash2 size={15} aria-hidden="true" />{deleting ? "Brisanje…" : "Obriši razgovor"}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {canDelete && (
        <ConfirmDialog open={confirmDelete} title="Obrisati razgovor?" confirmLabel="Obriši razgovor" onClose={() => setConfirmDelete(false)} onConfirm={deleteSelected}>
          <p>{selected?.channel === "test" || selected?.channel === "test_call" ? `${CHANNELS[selected.channel].label} i njegov zapis biće trajno obrisani.` : <>Razgovor sa „{selected ? displayName(selected) : ""}“ i njegov zapis biće trajno obrisani.</>}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
