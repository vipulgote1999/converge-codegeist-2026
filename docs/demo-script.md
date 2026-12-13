# Converge — demo video script (target ≤ 4:30, hard limit 5:00)

Record on the **sample workspace** (deterministic). One live beat (step 6,
optional) only if the clean-site rehearsal in the install guide passes.
Narration notes in *italics*; on-screen actions in plain text.

## Shot list

| # | Time | Screen action | Narration |
|---|---|---|---|
| 1 | 0:00–0:25 | Jira queue / dashboard, cursor resting. Title card: "Converge — escalations that arrive engineering-ready" | *Three customers reported checkout breaking this morning. Three agents are working three separate tickets. Nobody knows it's one bug.* |
| 2 | 0:25–0:55 | Open **Apps → Converge**. Sample banner visible. Cluster inbox: SUP-101/102/103 cluster on top (3 orgs, likely ENG-214 55%). | *Converge clusters duplicate reports across organisations — not a score dashboard; it produces the linked, evidence-backed bug engineering actually needs.* |
| 3 | 0:55–1:50 | Click the cluster. Packet: Symptom → SUP-101 → ENG-214 → PR-812 → CONF-77/CONF-31. Expand two Evidence receipts. Point at suspect PR-812 (changed 07:30, first report 09:00) and the CONF-77 rollback decision. | *Every hop carries its receipt: the signature overlap with ENG-214, the suspect change timed just before the first report, and the recorded decision to roll back if timeouts persist.* |
| 4 | 1:50–2:15 | Scroll to "Who knows this — ask them" (maya/omar/priya + questions). | *And it tells the responder exactly who holds the context — and the specific question to ask them.* |
| 5 | 2:15–2:50 | Click **Escalate**, then **Confirm escalation**. Result line: bug ENG-214 linked to SUP-101, SUP-102, SUP-103. | *One confirmed click links all three customer requests to the one bug and posts the packet. In a real workspace those comments land on the customer tickets automatically.* (Sample mode writes nothing — say so plainly.) |
| 6 | 2:50–3:40 | OPTIONAL live beat: switch banner to a real project key, or open Rovo chat → Converge agent → starter "What is escalating across organisations right now?" | *The same engine sits behind the Converge Rovo agent — ask it in chat, it answers from the same clustered evidence, and it will not write to Jira without your explicit confirmation.* |
| 7 | 3:40–4:10 | Issue panel on SUP-101 (if recorded) or back to dashboard zoom on cluster row. | *The panel lives where agents already work — on the request itself — so the next duplicate is recognised in seconds, not after three separate escalations.* |
| 8 | 4:10–4:30 | End card: "Converge — time-to-link: seconds, with receipts." + category line. | *Support gets one escalation. Engineering gets one bug with its evidence. Customers get one fix. That's context doing work.* |

## Generated B-roll (fast path, cycle 44)

`node scripts/record-demo.mjs` records the core flow headlessly to
`docs/demo/converge-demo.webm` (~26s, 1280×800, silent): dashboard →
evidence receipt expand → escalate+confirm → stale nudge → what-if
toggles → markdown receipt. Options:
- Add voiceover over the B-roll in any editor (YouTube trims/audio, OBS, or CapCut), reading the narration column above (shots 2–5 condensed).
- Or re-record live per the shot list below for the full narrated cut.
Upload whichever version you use as **public** on YouTube and paste the link into `docs/submission.md`.

## Recording checklist

- [ ] Fresh clean site, app installed from the Sharing link (rehearsal passed).
- [ ] Sample workspace is the FIRST thing visible (default on open).
- [ ] Zoom 125–150% for readability; cursor slow, no fast cuts mid-click.
- [ ] No real customer data on screen; sample banner stays visible in shots 2–5.
- [ ] Upload **public** on YouTube; paste link into Devpost + `docs/submission.md`.
- [ ] Video < 5:00 total including end card.
