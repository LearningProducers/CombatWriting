# Combat Writing

**"Reading is Peace. Writing is War."**

Combat Writing is a single HTML file that battle-tests your communications.
You bring the draft and the context; a crew of AI models attacks it from
several angles; the weak parts get exposed and the strong parts survive.
This README describes v41.37.

## What it does

One session, four stages, each a card on the ALL STAGES tab:

- **STRATEGY.** Your source material and a context brief.
- **SPARRING.** Rounds with the crew on your pieces. The crew reads your
  source material and brief on its own; fire a slot, or send a custom round.
- **BATTLE.** The final draft under fire: signal-to-noise and red-flag
  checks read the draft automatically; synthesis rounds answer what you put
  in the field.
- **CHAMPION.** Publish, and record what worked.

Around the session: FLOWCHART and METHODOLOGY explain the process; the
INSIGHT VAULT keeps what you learned; CANON holds what you published. The
fields open fullscreen and copy with one click, and the source material,
the brief and the crew's responses can be read aloud for proofreading by
ear. EXPORT ALL saves everything (the session, the vault, the canon, the
saved slots) as JSON and import restores it; a print summary lays the
session out on paper.

**Groq Cloud Crew.** One API key, saved in the app, and you have two slots
from two different model families, picked from Groq's live catalog. The
page reads the catalog when you save the key, at load, and whenever a model
id stops answering; slot A takes an OpenAI open-weight model and slot B a
Qwen model, the preferred id if it is live, else the newest live one in the
family, else the newest from another vendor, else the slot reads NO SECOND
VOICE. No model id is pinned in the code, so a retired model never strands a
slot, and the label always names what is running. Each slot keeps up to
four short notes on its own earlier rounds, each marked with the version of
the draft that round read, and sends them only on a follow-up round (SFQ, N,
SN, or a Human Processing prompt); a fresh read gets none. The key is kept
in your browser's storage, goes only to Groq, and is never exported with a
session.

**Offline AI.** Run the crew's judging locally with Ollama and the Dolphin3
model (8B). Desktop only. The setup drawer walks you through it: install
Ollama, `ollama pull dolphin3` once, then start it with the command the
drawer shows and leave that terminal open for the session. On the site that
is `OLLAMA_ORIGINS=https://combatwriting.learningproducers.com ollama serve`,
which lets this site reach your Ollama. Pages served from your own computer
can reach it too; a copy opened from your disk shows `OLLAMA_ORIGINS=* ollama serve`, because a browser names no origin
for a file. The page looks for Ollama once you open that drawer with `?`, and
at every load once it has found Ollama in that browser; if the browser asks
whether the site may reach your local network, allow it.
An offline round sends your text to Ollama on your own machine and nowhere else; responses take minutes, not seconds. With a Groq key saved, the page still asks Groq for its model list each time it loads.
When you switch offline mode on, a banner above the drawer says for a few
seconds what the local model is reliable for and what it is not.

## How to run it

Open [combatwriting.learningproducers.com](https://combatwriting.learningproducers.com).

Or press DOWNLOAD in the header, save the file it offers
(`CombatWriting_v41.37.html`), and open it from your disk: the app runs from a
file, works offline once you have a copy, and keeps your session in the
browser's own storage. No build, no server, no dependencies. The page has a
phone layout; offline AI needs a desktop with Ollama.

For Claude Code there is the [Combat Writing plugin for Claude Code](https://github.com/LearningProducers/CombatWriting-Plugin); its README describes Combat Writing as "a 19-step method in four stages, Strategy, Sparring, Battle, Champion, in which a draft is attacked by several AI models, rated against written rules, and the record shows what was caught."

## What changed at v41.8, v41.9, v41.10, v41.11, v41.12, v41.13, v41.14, v41.15, v41.16, v41.17, v41.18, v41.19, v41.20, v41.21, v41.22, v41.23, v41.24, v41.25, v41.26, v41.27, v41.28, v41.29, v41.30, v41.31, v41.32, v41.33, v41.34, v41.35, v41.36 and v41.37

The previous README was born with the v41.7 public source and had its crew
sentence updated at v41.8; everything else on this page is new.

- **v41.8.** The crew slots resolve from Groq's live model catalog instead
  of ids written into the file. A model Groq retires no longer leaves a
  slot showing an error: the slot re-reads the catalog and moves to the
  next live model in its family, or to another vendor's, or reads NO
  SECOND VOICE, and says which.
- **v41.9.** A round too long to leave room for a full reply is refused
  with a "Too long to send." message that says how much to cut. Before, a
  Battle round over the model's per-minute limit stayed on "Groq
  thinking..." with no message, and a round just under the limit was sent
  with too little room for the reply.
- **v41.10.** The terms. The header of the app file no longer offers
  personal-use terms with permission to modify; it states that this
  repository grants no license of any kind and names the plugin repository
  as the only place a license is offered. A `COPYRIGHT` file at the
  repository root carries the same statement, and `gmail.html` points to
  it. Nothing in the app's behavior changed; the version moved because the
  header is part of the file whose hash the prior-art record lists.
- **v41.11.** The AI crew setup. The button that opens it reads AI CREW
  in place of a "?". The open panel scrolls, so its last lines can be
  reached; before, 178px of it could not. Three steps come first and the
  reference text folds under two titles, closed. Both crew slots start
  switched on for a visitor who has not set them.
- **v41.12.** The crew memory is explicit. Before, a slot kept its last
  four exchanges and sent them back as chat history on every round, a
  fresh read included, with nothing that said which draft each answer was
  about. Now a slot keeps one short note per completed round: the round,
  the rating the reply stated if the round asks for one, the opening of
  the reply (120 words at most), and the version number of the draft it
  read. The notes go out only on a follow-up round (SFQ, N, SN, a Human
  Processing prompt), as one labeled block that names the draft version of
  each note and of the round. A fresh read (the Sparring rating round, the
  S/N Ratio check, the Red Flag check, FQ) sends none. After each round a
  closed MEMORY SENT fold beside the slot's answer shows exactly what went
  out. The cost: a session saved on v41.11 or earlier starts with empty
  crew memory, once; everything else in it loads as before. Fixed on the
  way: crew memory now survives a reload, and an import or a new session
  no longer carries over the memory of the session it replaces.
- **v41.13.** Import checks the file before it writes anything. A vault,
  canon or saved-slot list of the wrong shape reads "Invalid file." and
  leaves the page as it was; a file made by EXPORT ALL imports unchanged.
  The stored timestamps of vault, canon and saved-slot entries are shown as
  text, never as markup, and one bad stored entry no longer stops the page
  from loading. A copy of the page saved before v41.13 keeps the old
  behavior until it is downloaded again.
  Saved slots: a crew note in a slot whose draft number is not a whole
  number up to 1,000 is dropped when the slot loads, so a crafted slot can
  no longer stop the page at every load.
- **v41.14.** A reply, a retry and a key check stay with the project, the
  request and the key they belong to. Opening another project (a new
  session, a clear, an import, a slot load, a delete of the active slot)
  ends the requests still out: the project left behind keeps the answer it
  had, and the new one starts with every button ready. A retry on a slot's
  new model sends the texts of the first request. DISARM and the cancel
  button end every request of the slot, waiting starts and retries
  included. The "Groq thinking" line is never saved as an answer.
- **v41.15.** SAVED shows only when the text is in storage. When there is
  no room, the page says so, keeps its text and stays on its project; an
  import then changes nothing. Typing is saved before a slot load, a new
  session and a page exit. EXPORT ALL writes one snapshot: the session and
  the open project's slot hold the same text. After a delete of the open
  project the page stands on an empty slot.
  Each tab keeps its own project. When two tabs change the same one, both
  versions are kept, the second in an empty slot, and the page says so. A
  button on a vault or canon entry acts on that entry wherever it stands in
  the list. Projects, entries and export files from v41.13 open as before.
- **v41.16.** An import that would replace saved projects, the Vault or the
  Canon asks first, with the counts now and in the file. It opens the whole
  project from the file and keeps nothing of the one before it. Crew notes
  from a file stay in use as quoted text, marked as imported, never as the
  model's own earlier reads. A field of the wrong type in any saved project
  reads "Invalid file."
- **v41.17.** The offline Red Flag round shows a verdict only when the
  model's answer holds one in the form the prompt asks for. Otherwise it
  reads VERDICT UNAVAILABLE. READ THE ANSWER. with the whole answer below.
- **v41.18.** A reply is kept with the model that gave it. The print, the
  .txt, COPY ALL and the expanded view name that model after a change of
  model, a disarm, a reload, an export and an import; a small edit adds
  "(edited)". A round that fails or is cancelled leaves the last good reply
  in the box, and its message stands in a line beside it that is never saved
  or exported. MEMORY SENT shows what went out, also when the round failed.
- **v41.19.** The print, the .txt and the crew notes take a rating only from
  the first line of a reply, in the form the prompt asks for: a whole number
  from 1 to 10, never 7. A number anywhere else is prose, and no other line
  of the reply is left out.
- **v41.20.** Offline AI uses Dolphin3 when it is installed, else a model
  that runs on this computer, and names the one it uses. A model that Ollama
  runs in its cloud is never used offline. Read aloud, offline, uses a voice
  the browser marks as local, and asks before any other.
- **v41.21.** COPY ALL copies the boxes the present mode shows, and a line on
  the page names any filled one it left out. The print and the .txt hold
  every filled box, the publish plan and the insights included, and mark one
  the mode hides. A field changes only where the app's own copied text came
  back encoded; everything else stays as typed.
- **v41.22.** The drawer names the model each slot runs, and says so there and
  on both slots when only one is left or both run the same one. A slot the
  page switched off for want of a model comes back on with one; a slot the
  person switched off stays off. The key check says what went wrong: only a
  401 is an invalid key, and a saved key is kept.
- **v41.23.** A project shows as published by its own identity, never by a
  title an older entry shares. The number beside a saved project is the one
  the page loads. DOWNLOAD saves a file only when it got the app. CLEAR
  SYNTHESIS ROUNDS takes the rounds' answers with it.
  One damaged saved project, Vault or Canon entry shows as damaged, leaves
  the rest of its list working, and is never written over unasked.
- **v41.24.** The marks around the quoted notes of an imported file stand
  once: a run of three or more `<` or `>` inside a note becomes one.
- **v41.25.** NOT SAVED and SAVE FAILED stay up while the text on the page is
  in no saved project, until a save works, the page is cleared or another
  project is open.
- **v41.26.** With several requests open on one answer box, a request that
  is cancelled or fails gives back the newest text the box held, under the
  name of the model that gave it.
- **v41.27.** A first visit. The Strategy card opens with the first step: one
  line and one button that opens the AI crew setup, then arms the crew once a
  key is saved. The setup says where a draft goes. The page looks for Ollama
  only after the offline setup is opened, or in a browser that has found it
  before: a person who already uses offline AI presses `?` once after this
  update before the button turns green. On a phone the key field no longer
  zooms the page, buttons are at least 24px, and the tab bar shows that it
  scrolls. The SESSION tab reads ALL STAGES.
- **v41.28.** The page says what is true. A draft and brief too long for one
  round, or a Final Draft, show a line with both numbers before the round is
  spent; before, the notice came with the reply. The command that starts
  Ollama lets in the site's own address and no other site, where it used to
  allow every site; a copy opened from a disk keeps `*`. Neither command was
  run against a real Ollama for this change. The memory note in the AI crew
  setup names every case of how a note is cut, and the offline texts no
  longer say the model runs on the CPU.
- **v41.29.** Small things. After a new session or a clear, READY no longer
  lands over a label that came after it, such as IMPORTED. A long line
  beside an answer shows a gold edge where more text waits. With the crew
  armed and Sparring in focus, the buttons of each slot stand under its own
  box. The file map at the top of `index.html` names its sections and
  carries no line numbers.
- **v41.30.** Four sentences now say what the page does. The line under the
  export buttons said the export holds only what is visible; it holds every
  filled text box in the four stages. The AI crew setup said that naming the
  final draft in a question was enough to send it; only INCLUDE FD IN
  SYNTHESIS sends it, and that switch's own note now names what else can go
  out with a round. The setup also named a button that is not on the page;
  it now names the two that are. No behavior changed.
- **v41.31.** Three functions that nothing on the page called are gone from
  `index.html`: `goTo`, `getMemTokenBudget` and `clearBattleStage`. No
  behavior changed.
- **v41.32.** Two sentences said more than the app does. This README said
  that with offline AI nothing leaves your machine. An offline round goes
  only to Ollama on your machine, but with a Groq key saved the page still
  reads Groq's model list at every load. The line that opens the Sparring
  part of the print and of the .txt said that only what fired is there; the
  part shows the boxes with text, an answer pasted by hand too. No behavior
  changed.
- **v41.33.** Nine faults a stranger can meet. A second tab that is only
  opened and closed no longer splits a project in two. An old backup whose
  open text differs from its saved project loses neither: both are kept and the
  page says so, or it asks first when all five slots are full. A browser that blocks saving is named at the top of the
  page, and a key that could not be saved is never called saved. Sparring and
  Battle open with where the crew comes from, and on a phone the SPARRING tab
  brings the first fire button into view. A Groq round with no answer ends
  after two minutes and gives the text back. While a round runs on an answer
  box it cannot be typed in, so no typed word is replaced, and COPY ALL no
  longer copies the waiting line. The offline setup and this page say what
  can reach Ollama, what keeps running, and where the key goes. NEW SESSION
  in a second tab, after the first tab went on with the project, no longer
  ends in lost text. SAVE KEY no longer waits for good when Groq never
  answers: the check ends after two minutes and says so.
- **v41.34.** A clear is instant and can be taken back. The clear buttons
  ask nothing, and a bar at the bottom offers UNDO. The UNDO of a box ends
  when you reload the page or open another project. CLEAR in the header takes
  the whole project, so its UNDO lasts through a reload of the same tab. It
  ends when you press CLEAR again, open another project or close the tab.
  HIDE ends every UNDO. While the bar shows, the cleared text is still kept
  in that tab. If the browser can't keep that copy, CLEAR asks first. When
  you clear a box and then press CLEAR, UNDO brings the project back as it
  stood at CLEAR, without that box's text. If you duplicate the tab, both
  tabs offer the UNDO, and the project can come back twice. With five saved
  projects, IMPORT and NEW SESSION name the project they ask to write over:
  All slots full. Overwrite slot 2: "Its title"? In a second tab whose
  project a save had moved to another slot, an import of a session file, and
  NEW SESSION after a reload of that tab, no longer ask for the slot that
  holds the first tab's newer text.
- **v41.35.** Four small faults in the buttons. When the Groq key was removed
  in another tab, ▶ did nothing. It now says why. While a round runs, 📋 and
  🔊 take the earlier answer, never the waiting line. With the browser's
  storage full, ARM GROQ works at least until you reload the page, DISARM
  holds after a reload too, and a slot whose switch or model can't be saved
  stays as it was and says so. CLEAR on an empty page no longer ends the UNDO
  of a box you cleared before it.
- **v41.36.** The page's own words are right in two places. A crew reply in a
  project saved before v41.18 was copied and printed under the name of
  today's model. It now keeps the model name the project was saved with. When
  the project holds no model's name for that slot, a Battle reply says "Model
  not recorded", and a Sparring reply still goes under the name in its box:
  with the crew armed, that is today's model. A project that v41.18 or a later
  version has already saved can't get the old name back. The two questions
  that ask to overwrite a saved project have a colon before its title.
- **v41.37.** The offline banner speaks of the model that runs. When Dolphin3
  is not found and another model runs, the banner names that model and says
  we have not tested it with Combat Writing. The Dolphin3 text is unchanged.
  The label over the Groq crew no longer says AUTO-FIRE, because each slot
  waits for its own button. A function that nothing called is gone.

The repository also carries `gmail.html`, a separate one-page tool that
opens a prefilled Gmail compose from a link. It is not part of Combat
Writing.

## Provenance

A dated, commit-anchored lineage and prior-art record for Combat Writing lives
at [docs/combat-writing-prior-art.md](docs/combat-writing-prior-art.md): what
appeared in which version and when, how to verify it, and what related work
came before.

## Terms

Combat Writing is copyright Learning Producers, Inc. This repository grants
no license of any kind. You may read the source, run the hosted app at
[combatwriting.learningproducers.com](https://combatwriting.learningproducers.com),
and download the app file for your own use. No license to modify,
distribute, sublicense, sell or publish this software or any derivative is
granted here. The only place a license to Combat Writing is offered is the
plugin repository,
[LearningProducers/CombatWriting-Plugin](https://github.com/LearningProducers/CombatWriting-Plugin).
The statement is in the `COPYRIGHT` file at the repository root and in the
header of `index.html`. Groq's API and the models served through it, Ollama,
and the Dolphin3 model belong to their providers under their own terms;
nothing here claims otherwise.
