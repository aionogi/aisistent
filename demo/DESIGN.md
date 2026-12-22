---
name: aisistent
description: A light, conversational interface with azure accents, led by the product itself.
colors:
  blue: "#2159e8"
  blue-dark: "#1749c8"
  ink: "#142038"
  muted: "#62708a"
  text: "#4a5670"
  secondary-text: "#5c6d86"
  speaker-text: "#496798"
  success-detail: "#4d6a5b"
  line: "#e6eaf0"
  surface: "#f5f7fb"
  white: "#ffffff"
  call-surface: "#f1f5ff"
  selected: "#edf3ff"
  positive: "#307c5b"
  positive-surface: "#eaf5ed"
  pending: "#9b6720"
  pending-surface: "#fff4e7"
  pending-text: "#84561b"
  danger: "#b42318"
  danger-surface: "#fdf1f0"
  focus-ring: "#4676ee"
  border-control: "#d5def0"
  border-selected: "#d6e2fb"
  border-field: "#d7deeb"
  border-input: "#cfd8ea"
  pending-border: "#f1dcbd"
  hover-surface: "#edf1f8"
typography:
  display:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "clamp(46px, 4.4vw, 64px)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "clamp(30px, 3vw, 40px)"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  title:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: "-0.02em"
  body:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.75
  control:
    fontFamily: '"Manrope Variable", Manrope, sans-serif'
    fontSize: "14px"
    fontWeight: 700
rounded:
  field: "5px"
  control: "8px"
  card: "12px"
  panel: "16px"
  circle: "50%"
spacing:
  compact: "8px"
  small: "12px"
  base: "16px"
  medium: "20px"
  panel: "24px"
  large: "32px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "11px 19px"
  button-primary-hover:
    backgroundColor: "{colors.blue-dark}"
  button-large:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "11px 24px"
  playback-button:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    width: "100%"
  knowledge-input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "10px"
  landing-header:
    backgroundColor: "{colors.white}"
    textColor: "{colors.text}"
  scenario-tab:
    backgroundColor: "{colors.white}"
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "0 20px"
  scenario-tab-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.blue}"
  outcome-chip:
    backgroundColor: "{colors.positive-surface}"
    textColor: "{colors.positive}"
    rounded: "4px"
    padding: "4px 6px"
  conversation-detail:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "16px"
  hero-product:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.panel}"
    width: "460px"
---

# Design System: aisistent

## Overview

**Creative North Star: "A clear voice in a light workspace"**

This phrase describes the implemented system rather than a separately approved brand slogan. The interface uses white space, dark blue text and azure actions, and lets the product itself carry the page. The user selected call0.ai as visual inspiration; aisistent retains its lowercase identity and its own Serbian Latin copy.

**The landing shows the product, not an illustration of it (2026-12-22).** The hero is one call that becomes a request for the team, the simulation follows directly, and every section says plainly what works today. The embedded conversation and dashboard previews use denser rows, quiet dividers, and pale blue selection states. There is no decorative artwork. These notes capture the static Next.js prototype, whose example records and scripted interactions remain clearly labeled.

**Key Characteristics:**

- White surfaces, azure actions, and muted blue-gray supporting text.
- Self-hosted Manrope for headings, body text, and controls.
- A plain header bar on the page's own edges and a hero card that shows a call and the request it leaves.
- One section heading pattern (title left, one sentence right), one button shape, one container width.
- Compact, bordered demo panels with visible selection and keyboard focus.

Sources: `app/globals.css`, `app/page.tsx`, `app/layout.tsx`, the `ConversationDemo` and `DashboardPreview` component files, and (since M2) `components/workspace/*.module.css`. Most frontmatter values are literal colors in the CSS; since M2, `:root` in `globals.css` also exposes `--secondary-text`, `--selected`, the positive/pending pairs, and `--danger`/`--danger-surface` as variables. The sidecar (`.impeccable/design.json`) was generated before M2 and does not yet include `pending-text`, `danger`, or `danger-surface`; its tonal ramps are generated previews, not shipped tokens.

## Colors

White and pale blue surfaces give the saturated action color room to stand out.

### Primary

- **Azure** (`blue`): primary actions, selected controls, brand details, progress, and headline emphasis.
- **Deep Azure** (`blue-dark`): primary action hover.
- **Conversation Blue** (`call-surface`) and **Selected Blue** (`selected`): the call panel, assistant messages, and selected scenario tabs.

### Secondary

- **Outcome Green** (`positive`, `positive-surface`): successful illustrative conversation outcomes.
- **Pending Amber** (`pending`, `pending-surface`): example outcomes that need attention. Small amber text on the pale amber surface uses **Pending Text** (`pending-text`, 5.8:1) rather than `pending` (4.4:1). These status colors are not competing brand accents.
- **Error Red** (`danger`, `danger-surface`): validation messages, the error summary, problem counts on tabs, and destructive confirmations in the M2 screens. Always paired with a written message.

### Neutral

- **Ink** (`ink`): headings and principal content.
- **Text** (`text`, 7.4:1 on white): paragraphs people read on the landing, and the header links.
- **Blue Gray** (`muted`): supporting copy and quieter controls.
- **Secondary Text** (`secondary-text`): small workflow, FAQ, footer, timer, and supporting labels. **Speaker Text** (`speaker-text`) is tinted for the pale blue transcript surface; **Success Detail** (`success-detail`) supports the green completion message. These values reflect the final contrast correction.
- **Divider Gray** (`line`): panel boundaries and separators.
- **Recurring borders and states** (2026-12-07, CSS variables in `globals.css`): `focus-ring` (every keyboard focus outline, landing and app; at least 3.7:1 on the light surfaces, since 2026-12-22), `border-control` (outlined buttons), `border-selected` (pale azure cards and panels), `border-field` and `border-input` (fields and chat inputs), `pending-border` (amber notices and chips), `hover-surface` (hovered rows and menu items). Use the variable, not the hex value; a new recurring value gets a name here first.
- **Cloud** (`surface`): detail panels and the knowledge form.
- **White** (`white`): the page, navigation, fields, and primary panel surfaces.

**The State Has a Label Rule.** Pair outcome colors with their written status; retain selected-state semantics on interactive controls.

## Typography

**Display Font:** Manrope Variable, with Manrope and sans-serif fallbacks.
**Body Font:** The same family, self-hosted through `@fontsource-variable/manrope`.

The rounded letterforms keep the interface conversational. Headings use tight spacing and intermediate variable weights; controls are more compact and heavier. Time and count readouts use tabular numerals where implemented.

### Hierarchy

- **Display:** the frontmatter's display role is the desktop hero; up to 520px it is `clamp(34px, 10.8vw, 44px)`, so "Uvek pri telefonu." stays on one line from 320px.
- **Headline:** every landing section uses the shared `h2`, with no local sizes or colors. Two-tone headings (a second line in gray) are not used.
- **Title:** the workflow step headings. The call-panel title is 24px; dashboard headings have local sizes appropriate to their panels.
- **Body:** section introductions are 16px, step and FAQ answers 15px, all in `--text`. The hero introduction is 17px (16px on phones) within 460px.
- **Control:** the shared landing action (15px on the large button). Scenario and playback controls use a slightly lighter weight (600).

Text sizes (2026-12-22): 12px is the smallest size anywhere, illustrations and the dashboard miniature included. Landing text people read is at least 13px (notes, captions, footer) and 15-17px for paragraphs. The conversation simulation's transcript uses 14px messages with 12px names and notes. Paragraphs use `text-wrap: pretty`, so a last word is not left alone on a line, and FAQ answers are at most 68 characters wide.

## Layout

The landing container is centered, capped at 1140px, and keeps 32px desktop side gutters (20px up to 800px). **Every block shares these edges**: the header, the hero, the simulator, the channels, the dashboard, the closing section and the footer. The hero divides copy and product card 1.1 to 1; workflow steps form three columns of plain text under a rule. The order is hero, simulation, how it works, channels, workspace, handoff to the team, questions, closing.

The simulator separates the call controls from the transcript in a `.91fr / 1.09fr` grid. The dashboard places a 190px sidebar alongside a flexible content pane. Interior spacing repeatedly uses the compact-to-large values in the frontmatter; major sections use generous, individually tuned vertical padding rather than a universal section token.

At 1100px the hero gap and header spacing tighten. At 800px the landing page gains 20px side gutters, stacks the hero and the section headings, turns the steps into rows, and reveals a menu button. At 780px the simulator stacks its panels and retains four scenario choices in one row. At 700px dashboard navigation moves above its content. Additional 390px and 380px rules compact the dashboard and simulator respectively. A 960px dashboard breakpoint narrows its sidebar.

## Elevation & Depth

Functional surfaces use pale fills and thin borders. Only the hero card has a soft shadow, so the product moment is the one raised thing on the page.

### Shadow Vocabulary

- **Hero card** (`0 24px 48px -32px #1d4b9640`): the call and its request.
- **Open phone menu** (`0 24px 32px -24px #1d4b9640`): the menu under the header.
- **Phone ring** (`0 0 0 10px #e8eeff`): a tonal ring around the simulator phone icon; playback adds another pale ring.

Colored glows, blurred halos and tilted cards are not used.

## Shapes

Common controls use modest rounded corners (8px), fields use tighter corners, cards 12px and major panels 16px. Circles belong to the phone indicator, avatars and status dots; pills to the "Pomoć" button and a few app controls (suggestions, call buttons), never to landing buttons. Message bubbles have asymmetric corners to distinguish assistant and caller sides. Nothing is rotated. Lucide icons and the landing brand's inline SVG provide the line-art vocabulary.

## Components

### Buttons

Azure buttons carry the principal action. There is one shape (8px corners); the large button is only taller and wider.

**One Main Action Rule (2026-12-07).** The landing page has one main action, "Isprobajte demo" (to the conversation simulation), with the same words and the same azure button in the header, the hero and the closing section. Every other link is a text link with an arrow. Links that lead into the product ("Podesite svog asistenta", to onboarding) are azure text links. On screens up to 400 px the header button drops its arrow, and up to 370 px it hides, because the hero shows the same button just below. When public sign-up exists, the main action becomes sign-up everywhere at once. The shared control has a minimum height (44px), while the large action increases it (54px). Hover changes the fill of shared buttons and, only for a mouse (`@media (hover: hover) and (pointer: fine)`), shifts them upward (2px); a press sets them back down and scales them to 0.97 (160 ms, `--ease-out`). Global keyboard focus uses a blue outline (3px) with separation (5px).

The simulator's full-width playback button has its own minimum height (48px), smaller upward hover movement (1px, mouse only), and a pressed state that returns to its starting position. Its label and icon reflect play, pause, resume, or replay.

### Chips

Scenario choices are rounded rectangular tabs with an icon, a written label, and a pale selected fill. They use a tablist with arrow-key navigation, Home/End handling, and a focusable associated panel. Outcome chips in the dashboard use green or amber plus written status; they are informational, not buttons.

### Cards / Containers

The simulator and dashboard are white bordered panels with rounded outer corners and clipped internal divisions. Conversation rows highlight on hover and selection. The selected conversation's detail card uses the Cloud fill, a small outlined icon tile, a heading, a summary, and an outcome line. The channel cards are white (the one that can be tried) or nearly white (the rest), each with a written status: "U testiranju" or "Planirano".

### Inputs / Fields

The knowledge editor uses visible labels, white fields, a thin cool-gray border, and the field radius. Input and textarea content has internal padding (10px). Keyboard focus uses an outlined ring (3px, offset 3px). The fields are required and have length limits; the textarea resizes vertically. No bespoke invalid or disabled visual treatment is defined. Added entries remain temporary example data.

### Navigation

The landing header is a plain bar with a bottom rule: the lowercase wordmark, compact section links, and a demo action. Section links are plain words: no chevron, because none of them opens a menu. The hero's secondary link "Kako radi?" ends with a down arrow, because it moves down the page (no play icon: there is no video). Mobile navigation hangs from the header rule as a bordered white surface, settling in from 8px above with a fade (200 ms, `--ease-out`, `@starting-style`); link activation closes it at once.

**Section jumps (2026-12-09).** The landing header scrolls away with the page, so its anchors use no scroll padding: each section's own top padding is the gap. "Isprobajte demo" lands with the simulator heading 24px from the top and the start button on screen; on desktop screens shorter than 820px, where both cannot fit, it lands at the industry tabs, 30-53px from the top. Recheck the start button's position at 1440x900, 1536x730 and 390x844 whenever the simulator's height changes.

**Tap targets (2026-12-09).** Every link and button on the landing is at least 44px tall on phones. Text links inside a line of text get the height through padding with an equal negative margin (`.footer-brand`, "Na vrh"), so the layout does not move. The dashboard uses vertical icon-and-label buttons on desktop and a horizontal row on mobile, with pale azure selection. The page includes a focus-revealed skip link.

### Hero Product and Conversation

The hero card (`figure.hero-product`) shows a call in three lines and, below it, the request the team receives. It must stay true to the product: the assistant introduces itself as an AI and leaves the final confirmation to the salon, the number is masked, and the caption says that the names and numbers are invented. The lines and the request rise in once on arrival (400ms each, within 1.7s) and then stay still; nothing on the landing loops except the waveform of a running simulation.

The simulator has a separate active waveform (0.85s), a progress indicator, timed messages, and a completion outcome. These animations visualize scripted text; they do not represent captured audio or a live call.

**Motion (2026-12-09, after the Emil Kowalski review).** Easing comes from two tokens in `globals.css`: `--ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`) for things that respond or enter, and `--ease-in-out` (`cubic-bezier(0.77, 0, 0.175, 1)`) for things that move on screen; no built-in `ease` on movement. UI motion stays under 300 ms: press 160 ms, menu and FAQ 200 ms, transcript messages 250 ms. Animate `transform` and `opacity` only; progress bars are full-width fills scaled with `scaleX` (`components/ProgressFill.tsx`), never animated widths. Movement on hover is for a mouse only. FAQ answers open with a 200 ms height and fade where the browser can animate to an automatic height (`interpolate-size`, `::details-content`) and open at once elsewhere. High-frequency workspace navigation does not animate.

Under `prefers-reduced-motion: reduce` nothing moves: keyframe animations stop, smooth scrolling is off, transforms no longer transition and hover or press shifts are removed, but colour and fade transitions stay so state changes remain visible. The transcript uses a polite live region, and FAQ disclosures use native `details` and `summary` elements.

## Application screens (M2)

The onboarding (`/onboarding/`) and workspace (`/workspace/`) reuse the landing palette and Manrope, but at working density: 14px base text, 13px labels, and 24–30px page titles instead of the landing display scale. Global `h2` sizing from `globals.css` is overridden in each module.

- **Shell:** a 248px sidebar (`#fbfcfe`, divider border) with the wordmark, a workspace card, icon-and-label navigation in pale azure selection, a setup-progress card while onboarding is unfinished (in the demo, a grey placeholder card holds its place while the tab's draft is read, so the page does not jump), and the storage note with "Obriši nacrt". Below 860px the sidebar becomes a header with a four-column tab row (12 px labels); the reset action becomes an icon button. The header row keeps its own height (`grid-template-rows: auto 1fr`). The onboarding stepper always shows its "Korak N od 5" line on phones ("Podešavanje u 5 koraka" on the start page) for the same reason. The overview's setup panel has a checklist icon beside the heading (no icon tile) and rows with dividers for the same five steps as the onboarding, not a box inside the panel; the sidebar card counts "N od 5 koraka". The landing's "Otvorite demo radni prostor" link (`/workspace/?primer`) loads the full example into an empty tab, never over a started draft, and only in the demo.
- **Onboarding:** a white top bar, a five-item step indicator (current step outlined in azure, completed steps in Outcome Green, locked steps dashed), and one white card per step on the Cloud background. Below 720px the step labels collapse to numbers with a "Korak N od 5" line, and actions stack full width.
- **Forms:** visible labels, 44px minimum control height, 6px field radius, azure focus ring, red border plus written message for invalid fields, and an error summary with links that focus each field. Choices use radio cards with a pale azure selected state; booking uses a switch. Inputs use 16px text on narrow screens to avoid mobile zoom.
- **Feedback:** notices in info (pale azure), success (pale green), and warning (pale amber) variants; native `<dialog>` confirmations for destructive actions; a skeleton loading state while the browser-tab draft is read.
- **Read-only sessions (M3):** members, and owners/admins who still need the MFA step-up, see summaries and labels instead of inputs that would ignore them: the assistant page shows the configuration summary, team roles appear as chips, edit links read "Pogledaj", and the sidebar says "Samo pregled". The step-up notice is a warning with a "Dvofaktorska potvrda" link that returns to the organization.
- **Organization page (M3):** "Firma" in the navigation for every role. White panels for export (secondary button) and leaving (text button behind a native confirmation dialog), and for owners a delete panel with a light red border, the organization name typed into a field, and a red button that stays grey and disabled until the name matches.
- **Knowledge import:** "Uvezi iz fajla" (demo) or "Uvezi odgovore" (organization), secondary, beside "Dodaj odgovor" opens a pale azure panel like the knowledge editor. In an organization a segmented control picks "Iz fajla" or "Sa stranice sajta". File: a short hint, collapsible format examples in monospace boxes, a Serbian file button with the chosen file name. Web page: a hint that only that one public page is read, an "Adresa stranice" field and "Učitaj stranicu"; the summary names the page title and host and reminds that site text may be outdated. Both: a bold summary, a white scrollable list (max 420 px) of every entry with an 18 px checkbox, the question in bold and the answer muted, an "Izaberi sve" / "Poništi izbor" text button, collapsible skipped rows or items with reasons, and "Dodaj N odgovora" (ticked entries) / "Otkaži".
- **Entry page and firm menu:** sign-in lands on `/app/`, which uses the account page's frame (a "Nalog" and an "Odjava" outlined link in the top bar): a white card "Dobro došli, <ime>" with the create-firm form, or "Izaberite firmu" with the bordered firm list. In a firm, the sidebar's workspace card is a `<details>` menu with an up-down chevron; open, it lists "Vaše firme" (the current one in pale azure with a check), then "Nova firma", "Nalog" and "Odjava" with icons. On phones the card stays visible above the tab row as a compact row.
- **Suggestions (rule: nothing is entered on the person's behalf):** empty fields show only a placeholder. In a real firm the industry's typical hours appear in the same dashed box with one "Primeni ovo radno vreme" pill, and its usual tone and topics for the team carry a small pale azure "Preporučeno" pill without being selected. Typical services (business form) and customer questions (knowledge page) appear in a dashed pale azure box with a grey explanatory line and white pill buttons with a plus icon and azure text. A service pill adds the name and focuses its duration field; a question pill opens the answer editor with the question filled in and focus on the answer. Pills disappear once their item exists.
- **Test chat (M4):** "Isprobaj asistenta" is a primary link in the Asistent page header and opens `/assistant/test/` (Asistent stays highlighted). It has an "AI asistent" badge and a white rounded panel at most 820 px wide. The header holds the assistant's initial in a pale azure circle, its name, "AI asistent · firm" and an outlined "Novi razgovor". The scrolling log reuses the transcript bubbles: the greeting and replies in pale azure on the left, "Vi" in white with a border on the right. A grey italic "Piše odgovor…" shows while waiting. Below is a 2-row textarea with an azure "Pošalji" button (stacked full-width on phones), then a grey hint with the shortcut, the counter, the AI caveat and a link to Razgovori. In Razgovori, test conversations show a flask icon and "Probni razgovor", with no duration.
- **Website chat (M4):** "Kanali" (globe icon) sits after "Baza znanja" in a real firm's navigation; on phones the navigation becomes two rows of four. The page has an amber "Probna faza" notice and a "Chat na vašem sajtu" panel with:
  - the switch row "Chat na sajtu";
  - a websites textarea (placeholder only, one site per line);
  - a narrow number field for the daily limit and a left-aligned azure "Sačuvaj";
  - after saving, a grey monospace embed code with "Kopiraj kod".

  A second panel, "Zaštita od zloupotrebe", lists the protections in plain words. On the firm's website, `widget.js` shows a 56 px azure round button (a chat icon, a close icon when open) in the bottom right. Above it opens a 380 × up to 600 px white frame with 14 px corners and a soft shadow; on phones it is nearly full screen. The chat page reuses the test chat's header (initial, name, "AI asistent · firm", an icon-only "Novi razgovor"). Below the header, a grey notice says an AI answers and what not to type. The log uses the same bubbles, and the 16 px field (no zoom on phones) sits beside an azure square send button. An ended conversation replaces the form with an explanation and "Novi razgovor". In Razgovori these conversations show a globe icon, "Chat sa sajta" and "Posetilac sajta", with no duration.
- **Requests for the team:** in Razgovori, a toolbar toggle "Otvoreni zahtevi (N)" (clipboard icon, azure background when on) filters the list. A row with a request shows an amber "Otvoren zahtev" or a green "Zahtev rešen" chip instead of the outcome. The detail shows a "Zahtev za tim · <vrsta>" card above the summary: amber-tinted while open, white when done. It holds a two-column field list (Ime, Telefon as an underlined azure `tel:` link, Šta traži across both columns, Željeno vreme), with one column on phones, and a left-aligned "Označi kao rešeno" or "Vrati u otvorene" button. On a set-up firm's overview, the Razgovori card becomes an amber "Zahtevi za tim" card with "N otvorenih zahteva" and "Pogledaj zahteve" while any are open.
- **Website chat preview:** "Pogledaj na probnoj stranici" (eye icon, secondary button) sits under the embed code in Kanali, for every member. The preview page has a dark ink bar on top: "Probna stranica." with the status and a white-outlined "Nazad na Kanali". Below it is an invented website, deliberately unlike aisistent: a warm off-white background, a brown round initial and serif headings. It shows the firm's name and description, its address, and two columns, "Usluge" and "Radno vreme", with dashed row lines. Empty fields show grey italic placeholders ("Naziv vaše firme", "Ovde stoje vaše usluge."), and a closed day shows "Zatvoreno". The columns stack on phones.
- **Voice test call (M4):** "Probni poziv" (phone icon, secondary button) sits before "Isprobaj asistenta" in the Asistent header and opens `/assistant/call/`, with an "AI asistent" badge and a back link. A centred white panel, at most 560 px wide, holds the assistant's initial in an 84 px pale azure circle (two soft azure rings while it speaks, no animation with reduced motion), its name, a polite status line ("Spremno za poziv.", "Povezujem…", "Čekam da se … javi…", "… govori", "Vi govorite", "Slušam", "Poziv je završen.") and a large tabular timer. A green pill "Započni probni poziv" (then "Pozovi ponovo") starts it; during the call an outlined mute toggle and a red pill "Završi poziv" replace it, stacked full-width on phones. Errors (microphone refused, no answer within 20 seconds) appear as a warning notice in the panel. A small grey hint below explains the microphone prompt, the 5-minute limit, that no audio is recorded, and links to Razgovori. In Razgovori these calls show a phone icon and "Probni poziv", with "Vi" as the caller.
- **AI disclosure warning:** when the greeting does not say the assistant is an AI (Latin or Cyrillic), a warning notice under the greeting field explains why and offers an outlined "Dodaj u pozdrav" button, which appends "Ja sam <ime>, AI asistent." in the greeting's script.
- **Account sessions:** a white "Prijave na uređajima" card on `/account/` with a bordered list (bold sign-in time, small grey activity and expiry line), a short advice note, and an outlined "Odjavi me sa svih uređaja" button.
- **Stored conversations:** the same list and detail layout as the examples, with the "Podaci firme" badge, the retention period in the description, outcome chips (green for booked/answered, amber for handoff/unanswered), Belgrade times, and an outlined "Obriši razgovor" button with a confirmation dialog for owners and admins. Contacts without a name show "?" initials.
- **Icons and contrast:** every lucide icon gets `aria-hidden="true"` unless it carries its own `aria-label` (a unit test checks this). Small grey text on tinted backgrounds needs at least 4.5:1; use `#505e76` on `#e6ebf3` counts, `#56637a` for initials on `#e9edf5`, `#8a5a18` on the pale amber chip, and `#5c6d86` for 12 px notes.
- **No inline styles:** the production CSP blocks `style` attributes. Put fixed sizes in CSS (for example `:nth-child` heights for waveform bars) and set changing sizes through the CSSOM (`components/ProgressFill.tsx`).
- **404 and error pages:** a centred white card on the Cloud background with the wordmark, a title, one sentence, and a blue primary plus an outlined secondary action (global `.status-*` classes).
- **Help chat (landing, account and 404 pages):** an azure pill "Pomoć" button fixed 24 px from the bottom right (on phones up to 560 px, a 52 px round icon button 16 px from the corner, still named "Pomoć" for screen readers) opens a white 380 px panel with a 16 px radius and the hero-card shadow: a header with a pale azure chat icon, "Pomoć za aisistent", the grey line "Unapred napisani odgovori · nije AI", and icon buttons for a new conversation and closing; a light message area with a bordered privacy notice, pale azure replies on the left and azure visitor messages on the right; white pill links and suggested questions with azure text; a 44 px field with an azure send button; and a footer line with a "Privatnost" text button that expands a grey note. On phones the panel becomes a full-width bottom sheet and the button hides while it is open.
- **Firm overview:** a real organization's Pregled has its name as the title with the "Podaci firme" badge, four status cards (Danas, Baza znanja, Tim, Razgovori; the last muted while empty), a "Šta dalje" list beside "Kako se asistent javlja", and a full-width "Poslednji razgovori" panel with a dashed empty state. No invented data; only the demo shows examples. Workspace content is at most 1240 px wide and centered in the space beside the sidebar.
- **Example labels:** every demo workspace page header carries a "Primer podataka" badge; reply previews and example conversations state that they are rule-assembled and not AI output or real calls.

## Do's and Don'ts

### Do:

- **Do** preserve lowercase aisistent branding and Serbian Latin interface copy.
- **Do** reuse azure actions, white surfaces, pale selections, and the existing Manrope hierarchy.
- **Do** keep example labels beside simulated conversations, records, and outcomes.
- **Do** preserve keyboard focus, written status labels, and reduced-motion behavior.

### Don't:

- **Don't** present the hero card or the animated waveform as evidence of a live microphone or call.
- **Don't** bring back template patterns: a glowing orb, floating tilted chips, two-tone headings, numbered or illustrated step cards, a violet accent, a full-width azure closing band, or slogans in place of what the product does.
- **Don't** turn fixture metrics, status chips, or temporary knowledge entries into claims of customers, durable storage, or production readiness.
- **Don't** infer pricing, payment, security, or integration implementation from the prototype's visual polish.
