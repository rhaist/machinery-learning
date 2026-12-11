# Review of the interactive demos, December 2026

Scope: all 39 `.demo` elements in 21 chapters, judged on three questions. Does the demo teach the chapter's essence? Does it fit the reader's path through the book? Does the picture the PDF/EPUB prints carry the lesson without interaction?

Method:

- Built the site and rendered the book pictures with `scripts/book-shots.mjs`.
- Drove every control with Playwright and captured a frame after each action. The script lives outside the repo.
- Four Sonnet reviewers took the chapters in reading order. Gemini 4 Neon and Mistral Large 4 reviewed the same chapter text and code independently, without our verdicts.
- Claims marked **verified** were checked against the code or the picture. The rest are reviewer findings that nobody contradicted.
- Gemini's input was truncated at about 190 KB. It missed five chapters and all component code and `demos.js`, so its findings rest on prose and the inventory.
- Three Gemini claims proved wrong and were dropped:
  - "Try it:" headings leak into print. They don't: `build-book.py:77-79` strips the prefix.
  - Attention words are not buttons. They are: `role="button"` and `tabindex`.
  - The three training stages and the five are not bridged. They are, in `training.mdx:36`.

Verdicts: 12 keep, 21 fix, 6 rework, 0 cut. 32 of the 39 print pictures need a different state or a repair. The 7 that work as printed are static diagrams or TwoMemories.

Book checked: the PDF (328 pages) and EPUB were built with BasicTeX and the template's packages installed in user mode.

## Status after the fix pull request

Everything below was fixed in one pull request, except the items listed under "Not done". The book now builds to 372 pages with 46 pictures. HorizonExplorer is now a static chart. Every demo has a `data-title`, and every demo whose lesson is not its first screen has `data-print` states or a `book-only` layout.

- **Pipeline (S1, S2, legibility):** one figure per print state, shot at 520 px at 2× scale; `data-print-width` for wide demos; image height cap raised to 0.85 of the text height; script errors and overflow now stop the build.
- **2a, all twelve:** fixed. The ApprovalQueue verdict names both walls. The InjectionLab confirmation factor follows `approval-93`. Diffusion's caption says the order is fixed. DataPath names the provider behind each figure. PatchGap's tile reads "added to CISA's exploited list" and notes the April 2026 change. BaseRate's conclusion depends on the numbers.
- **2b:** fixed, except the Sampler's top-8 limit and the MoE scores (now labelled as made up), which stay as simplifications.
- **2d:** setup and payoff sentences added for NextWord, Sampler, TwoHop, SpotFailure, InstallRoulette, DataPath, AgentLoop and CompoundError.
- **S3, S4:** in-demo hints are web-only; the leak check over the built pages finds none.
- **S5:** DataPath, InstallRoulette, BaseRate, Injection, ContextDesk and SpotFailure carry a text or shape marker as well as colour.
- **Section 4:** new static figures for how-we-got-here (turning points), wrap-up (the model and its walls), inside-the-stack (quantisation), generating (send to last word), context-and-memory (retrieval) and agents-at-work (how clearly the world answers back). SandboxWalls and FrontierMatrix moved out of their Engineer boxes.

Not done:

- **strengths-and-limits table:** done as a draft ("Sort the task before you rely on the answer"); the pairs still need an editor's pass.
- **start-here strip:** the numbered list of the three stages already does the job, and the training chapter has the table.
- **Typed historical numbers** (Llama 3's tokens and FLOPs in ScalingFit, the 2023 detector preset in BaseRate): they describe fixed past events, so they cannot go stale.

## 1. Systemic findings, ranked

**S1. The book prints each demo's starting state, and for most demos the lesson is somewhere else.** All three model families agree.

- Step-throughs print step 1: ForwardPass, BpeMerge, KvCache, AgentTrace and Diffusion. Diffusion's step 1 is 16 empty boxes.
- Contrast demos print one side only: Sampler, TwoHop, BaseChatAgent, SerialDepth, Injection, HorizonExplorer, CompoundError and DataPath.
- Puzzles print unsolved: SpotFailure, ApprovalQueue and InstallRoulette.
- Injection prints the _human_ view, which is the opposite of its lesson.

**S2. Bugs in the book pipeline (verified).**

- `book-shots.mjs:44-45` clips to the 1000 px viewport, so tall demos are cut off.
  - Four pictures are clipped. The element height is measured, plus the 36 px margin, at 2×:
    - context-and-memory #1: 1181 px tall, so 217 px are lost and so is its title.
    - start-here #1: 1036 px.
    - prompt-injection #0: 998 px; the picture ends mid-word ("…of any / produc").
    - patch-gap #0: 977 px.
  - Fix: `fullPage: true` with page coordinates.
- Wrong captions, because there is no `data-title` and the first `<b>` is a step name:
  - start-here #1 prints as "Tokenize.".
  - generating #1 prints as "Prefill.".
- PatchGap has nothing to press but lacks `data-static`, so its caption says "Interactive in the online guide".
- **Legibility in the PDF.** The pictures are 760 CSS px screenshots scaled to the text block. That is about 60%, so 14 px panel captions print at about 6 pt (PDF p. 65, the Sampler). The isolation ladder (p. 149) is unreadable as well as clipped.
  - Fix: shoot at about 480 px, a width the demos already support for phones, so type prints near body size.
- `.aq-list{max-height:420px;overflow:auto}`: the approval queue prints rows 1–8. The malicious row is 23, so it never appears in the book.
- The crop margin picks up the Engineer box tint (`demo-attention-1.png`) and the tails of the heading above (supply-chain, your-data).
- attention #0: the SVG is 720 px wide inside a 634 px scroll box, so about 86 px of the sentence is outside the picture.

**S3. Text inside demo panels that addresses a web user is printed.** `<WebOnly>` only covers MDX prose:

- Attention: "Swipe sideways to see the whole sentence. Click any word."
- Sampler: "The right-hand column counts your samples. Greyed words were cut by top-p."
- Tokenizer: "Or type anything", "nothing you type is sent anywhere".
- ContextDesk: "Keep working and watch what happens to it."
- PatchGap: "Point at a month, or drag a finger…"
- InjectionLab: "Try a defence, or switch off one of the three legs."
- AgentLoop: "Try the gate below".
- Dead buttons, sliders and checkboxes print in every interactive demo.

**S4. Web wording or relative time that reaches the book (verified on the built HTML: the text node is not inside `.web-only`).**

- `beyond-autocomplete.mdx:39` "Try the experiment:"
- `agent-failures.mdx:36` "Look for the problem yourself:"
- `agents-permissions.mdx:51` "One of these thirty requests is not like the others" (see section 2)
- `agents-permissions.mdx:59` "The sandbox round shows the alternative." There is no round in print.
- `wrap-up.mdx:12` "Print it or bookmark it", `:72` the date badge "fades", `:74` "a link to report it"
- `frontier.mdx:43` "See where each direction stands this month" (relative time)
- `judging-claims.mdx:69` "Look at the site today" (relative time)
- `around-the-model.mdx:46` "You've stepped through a loop already. This time, watch…"

**S5. Meaning carried by colour alone, which a greyscale e-reader loses.**

- Injection: the injected sentence is only a red highlight.
- SpotFailure: the answer is only a thin red outline.
- MoE: the chosen experts are only amber.
- BaseRate: the 1,000-square grid uses four fills and the legend has no counts.
- ContextDesk: the bar segments have no labels.
- InstallRoulette and DataPath: the state is only a border colour (`global.css:729`, `:732`).
- One reviewer also found the same palette meaning different things in different demos:
  - Indigo is "frontier model" in AgentLoop, "conversation" in ContextDesk and "approve" in ToolGate.
  - Mistral disagreed.
  - Worth a single colour key in DESIGN.md.

**S6. The didactic gaps are mostly in the prose around the demos, not in the demos.**

- Missing payoff sentences:
  - start-here: "fluent and wrong" is never said after NextWord.
  - agent-failures: the answer, step 6 deleting the test, is never stated.
  - tokens: the German cost and the disguised phrase.
  - supply-chain: the text jumps to model files with no conclusion.
- Demos are not tied together:
  - "The firewall blocked the" runs through ForwardPass, Tokenizer, Sampler and KvCache, and TestParseHeader runs through BaseChatAgent, training and AgentTrace. The text never says "the same sentence as before".
  - prompt-injection never refers back to AgentTrace's planted instruction.
  - agents-at-work never uses CompoundError to explain why 80% shortens the horizon.
- Three drawings of the transformer stack (ForwardPass, BlockDiagram, KvCache) are never connected, and attention has a colour in only one of them.

**S7. AGENTS.md rule breaks inside demos (verified).**

- `demos.js:113` types "10–40T for frontier models" into a script. That is a time-sensitive figure, so it needs a claim's `demo:` line.
- ContextCost types a "1M-token maximum" and the Llama 3 70B context into the script. This is a reviewer finding.
- `demos.js:152` names "Strands Agents, Claude Agent SDK, LangGraph" in AgentLoop. That is products, not concepts.
- your-data's consumer row mixes several vendors' retention terms into one imaginary product. This is a reviewer finding, not checked.

## 2. Content: what the demos teach

A second pass looked only at content. The four Sonnet reviewers resumed with that brief. Gemini and Mistral received the demo code, each chapter's goals and takeaways, and the text around each demo.

- **V**: checked by me against the code, chapter or data.
- **M**: found by more than one model family.
- **R**: one reviewer, not checked.

Dropped:

- A "strawberry" contradiction: `tokens.mdx:45` already says "or the whole word as one token".
- Gemini's horizon-floor bug: no current data point is under 3 minutes.

Overall: the arithmetic in the demos is right almost everywhere. All three families checked softmax, temperature and top-p, the attention scores, KV-cache bytes, ForwardPass parameters, the scaling fits, compound error, base rates and the superposition angles. The problems are the mechanism a demo implies, invented specifics presented as fact, and text that contradicts the book's own sources.

### 2a. Wrong: the demo teaches something false

1. **The Qkv explanation uses a word the model cannot see yet.** **V M**
   - It says "'it' is looking for a thing that can be malformed" (`demos.js:423`).
   - "malformed" comes two tokens after "it", and the masking lesson in the same chapter says a word can only look back.
   - Fix: "'it' looks back for something that can be rejected. 'request' matches best."
2. **The two attention demos disagree on the same head.** **V**
   - Attention #0: request 56%, server 18%, self 10% (`demos.js:71`).
   - Qkv: 49%, 21% and 9%.
   - Clicking any other word in #0 shows a made-up default: self 45%, previous word 35%, the rest spread evenly.
3. **InstallRoulette turns a real, harmless case into malware.** **V**
   - It shows `huggingface-cli` as "install script contacts an outside server" (`demos.js:334`).
   - The chapter's own claim says it was a harmless test registration with more than 15,000 downloads (`claims.yaml:470`).
   - "react-codeshift … copied into hundreds of repositories" has no source. **R**
4. **InjectionLab contradicts the book's own figure.** **V M**
   - "Ask me before sending" halves the risk (`demos.js:282`), and the hint says "Most people approve most prompts". The approval-93 claim implies a factor near 0.9.
   - With the keyword filter on and 100 tries, the verdict reads "Likely leak. The keyword filter catches the trigger phrase." **M**
   - A blocked leg shows "≈0%", not "0%" (`demos.js:295`), which blurs the chapter's key difference between lowering the odds and blocking. **V**
5. **Diffusion is not diffusion as described.** **V M**
   - It fills blanks in a fixed order (`ORD=[0,2,4,7,1,3,5,6]`) and never revises a token.
   - "Most confident first" and "refining" are therefore false for this demo.
   - It shows only the speed-up. The chapter's own claims mention that each pass costs more and that hallucination increases.
6. **AgentTrace gets the order wrong in its key step.** **V M**
   - The "insight" about `line[:idx-1]` is credited to Call 3 (`demos.js:220`), but the file's contents only arrive after Call 3 ends.
   - Steps 4, 5 and 7 merge tool_use and tool_result under "Model → harness", which blurs the chapter's point that the model never runs the tool.
7. **CompoundError prints "100%" at its default settings with the check on.** **V**
   - The true value is 99.5% (`demos.js:250` rounds it up). That reads as certainty, and the check is a perfect detector with one retry.
8. **The approval queue undermines its own lesson.** **V**
   - `agents-permissions.mdx:51` primes readers to look for the odd request.
   - `:55` "Most people miss it" rests on a 93% approval rate, not a miss rate.
   - The sandbox verdict credits only the network rule, though the chapter teaches two walls and SandboxWalls shows `~/.ssh` stopped by the file-system wall. **M**
   - `git push` is only asked about despite "nothing else". **R**
9. **DataPath's consumer tier is not one product.** **R M**
   - It mixes Anthropic (5 years), Google (3 years, 18 months) and OpenAI (legal hold) lines. One row says both "kept until you delete" and "auto-deletes after 18 months".
   - Zero-retention plus a share link produces "nothing stored" next to "a public URL".
   - The business tier applies a rule that covers only the API.
10. **PatchGap's tiles compare different lists.** **R M**
    - "Newly confirmed as exploited" is wrong: a CISA list addition is not when exploitation began.
    - The 3.2× ratio spans the April 2026 scoring change. The caption admits it, but the headline number does not.
    - The ratios themselves are correct (4,396 against 1,390 and 123 against 58).
11. **A finding per minute is cited as per step.** **V**
    - `agent-loop.mdx:99` says "per step". The cited `ord-halflife` claim measures a constant chance of failure per minute of work.
12. **BaseRate's conclusion is fixed text.** **V M**
    - The sentence never changes (`demos.js:373`), so it contradicts the screen at 90/1 or at a high share of AI essays.

### 2b. Misleading: right in detail, wrong in what the reader takes away

- **NextWord's caption** says big assistants "are far larger and rarely get facts like these wrong" (`NextWord.astro:11`). That softens the chapter's own takeaway that fluent and correct are separate. **V M**
  - After the first word the demo picks the likeliest word every time, while chapter 4 teaches a dice roll per token. **R**
- **MoE bars are seeded random numbers** (`rnd(mi*7919+101)`). They are labelled only "Simplified". The token list (`def`, `SELECT`, `Grüße`, `∫`) suggests topic experts, which the caption denies. **V M**
- **ToolGate never shows the model wrong.** All four commands are scored well, and the slider (0.5–0.99) only changes one of them, while the Note right below says "measure before you trust it". Add one command the model scores confidently and wrongly. **V M**
- **AgentLoop** presents an unsourced seven-step "typical" pipeline in which a decision model screens input and judges "Done?". AgentTrace taught that "done" is the harness seeing no tool call, and the injection chapter says a screener only lowers the odds. It also names products (`demos.js:152`). **V M**
- **Sampler** applies temperature and top-p to the top 8 tokens only, which hold about 20% of the probability. Top-p 0.3 leaves one word, and high temperature never shows the long tail taking over. **M**
- **BaseChatAgent** is introduced as "three stages of training", but the third stage is training plus a tool harness. The transcripts are invented and not labelled as such. **M**
- **ContextCost** runs Llama 3 70B's cache to 1M tokens, although that model's window is 128k, and does not say so. The quadratic cost applies to processing the prompt. **M**
- **ContextDesk** compacts only above 100% and always drops the same detail. Its answer "Probably the current version, 3" invents a fact. **M**
- **HorizonExplorer**:
  - Its log-scale bars start at zero, so 27 hours looks about twice as long as 64 minutes when it is 25 times longer.
  - "Most real work needs the second kind of number" has no source.
  - The data matches `horizons.yaml`. **V R**
- **TwoMemories' button** brings in "test-time training" and "fast weights" twelve chapters early, without explanation, in the "nothing in between" slot. **M**
- **Superposition**: "almost, but not quite, at right angles" sits above a 2D picture with a −0.81 overlap. **M**
- **DualLlm**: "worst case: an odd summary" is too strong, because the output can still deceive or leak when it is displayed. **R**
- **Typed numbers that go stale** (AGENTS.md):
  - "10–40T" (`demos.js:113`) **V**
  - "8k to 128k+"
  - Llama 3's 15T tokens and 6.35e24 FLOPs
  - "now common"
  - the 1M maximum **R**

### 2c. Chapter goals with no demo or figure

The Sonnet reviewers and Gemini agree on these. Mistral counted more as covered.

| Chapter                  | Goals or takeaways with nothing that shows them                                           |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| start-here               | Three stages of building; "it does not learn from your chat"                              |
| tokens                   | Pictures and sound as tokens                                                              |
| attention                | Long text against older designs; no wall between instructions and data                    |
| inside-the-stack         | Quantisation (half the chapter); parameters and cut-off                                   |
| generating               | Why reasoning models are slower; "predictable, not more correct"                          |
| training                 | Tracing a behaviour to a stage; documents against fine-tuning; reward hacking             |
| beyond-autocomplete      | The tool loop (part 3 of the chapter's own three)                                         |
| strengths-and-limits     | Sorting a task into strength or weakness; invented facts look real                        |
| context-and-memory       | Product memory and staleness; retrieval and its attack                                    |
| around-the-model         | "A confident score must be measured" (ToolGate argues against it)                         |
| agents-at-work           | Where agents do well (checkable steps); benchmarks against everyday work                  |
| agent-failures           | Approvals and rollback                                                                    |
| agents-permissions       | Applying least privilege; "never a skip-permissions mode"                                 |
| supply-chain             | Model files that run code; tampered data and tools; number-only formats                   |
| your-data                | Choosing the right tool and settings                                                      |
| patch-gap                | What to patch first; inventory comes first; fixing is slow (the chart only shows finding) |
| judging-claims           | The four questions; verifying a person or a payment request                               |
| frontier                 | Product against research; ideas get absorbed (Diffusion's prominence argues against it)   |
| how-we-got-here, wrap-up | Everything: there is no figure                                                            |

### 2d. Missing setup and payoff sentences

A demo with no sentence after it leaves the reader to draw the conclusion alone:

- NextWord (fluent and wrong)
- TwoHop
- BaseChatAgent (no link back to the training stages)
- SpotFailure (the answer is never stated)
- AgentLoop (no conclusion)
- InstallRoulette and DataPath (no setup and no conclusion)
- Sampler

The recurring examples ("The firewall blocked the", TestParseHeader) are good, but the text never tells the reader they are the same example.

## 3. Per demo

Print state = what the book should show instead of the starting state. Controls are hidden in every case.

| Chapter              | #   | Demo                 | Verdict       | Main problem                                                                            | Print state                                                                    |
| -------------------- | --- | -------------------- | ------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| start-here           | 0   | NextWord             | fix           | The payoff ("Fluent, and wrong") needs clicks, is random, and the prose never states it | 2 panels: Canberra bars, then the Melbourne completion and "Fluent, and wrong" |
| start-here           | 1   | ForwardPass (Eng)    | fix           | Caption "Tokenize"; the picture is clipped; dense for chapter 0                         | Step 7 with the whole stack lit and the loop arrow; add `data-title`           |
| tokens               | 0   | Tokenizer            | keep          | The input box and privacy line print                                                    | 2 panels: English (12 tokens) and German (21)                                  |
| tokens               | 1   | EmbeddingMap         | fix           | The lesson (directions) is behind a toggle                                              | Directions shown                                                               |
| tokens               | 2   | BpeMerge (Eng)       | fix           | Starts at 0 merges                                                                      | Merge 12                                                                       |
| attention            | 0   | Attention            | fix           | Numbers contradict #1; "The" falls outside the picture; swipe/click caption prints      | Starting state ("it"), fitted to the width                                     |
| attention            | 1   | Qkv (Eng)            | keep          | None                                                                                    | 2 panels: "it" and "rejected" (shows the mask)                                 |
| inside-the-stack     | 0   | BlockDiagram         | keep          | Attention colour not shared with the other stack drawings                               | As is                                                                          |
| inside-the-stack     | 1   | MoE                  | fix           | The saving (2 of 8) is not stated; "chosen" is amber only                               | 2 panels: "def" and "Grüße"                                                    |
| inside-the-stack     | 2   | Superposition (Eng)  | keep          | Side detail, while quantisation (half the chapter) has no figure                        | As is                                                                          |
| generating           | 0   | Sampler              | fix           | Starts at T=1 with no contrast; the "your samples" text prints                          | 2 panels: T=1.0 and T=0.1                                                      |
| generating           | 1   | KvCache (Eng)        | fix           | Caption "Prefill"                                                                       | 2 panels: step 1 and 128k                                                      |
| training             | 0   | TrainingStages       | rework        | Print shows 1 of 5 stages; "10–40T" typed in script                                     | All five stages as one table                                                   |
| training             | 1   | ScalingFit (Eng)     | keep          | The disagreement between the Hoffmann and Epoch fits is lost                            | Both fits overlaid                                                             |
| beyond-autocomplete  | 0   | TwoHop               | fix           | "Try the experiment:" prints; the lesson is the swap                                    | 2 panels: before and after the swap                                            |
| beyond-autocomplete  | 1   | BaseChatAgent        | fix           | Prints 1 of 3 outputs, and the contrast is the lesson                                   | All 3 outputs stacked                                                          |
| beyond-autocomplete  | 2   | SerialDepth (Eng)    | fix           | Prints "answer directly", the state with no lesson                                      | 2 panels: both modes                                                           |
| strengths-and-limits | 0   | TwoMemories          | keep          | The research toggle prints as a dead button                                             | Starting state                                                                 |
| strengths-and-limits | 1   | Injection            | fix           | Prints the human view, the opposite of the lesson; payload is colour only               | The flat model view (or both)                                                  |
| strengths-and-limits | 2   | ContextCost (Eng)    | fix           | No single state shows n² against n; facts typed in script                               | 2 panels: 128k and 1M                                                          |
| agent-loop           | 0   | AgentTrace           | rework        | 4 lessons in one widget; prints step 1                                                  | 8-row transcript (actor, text) plus the token total                            |
| agent-loop           | 1   | CompoundError        | keep          | No panel with the check on                                                              | 2 panels: without and with the check                                           |
| context-and-memory   | 0   | ContextDesk          | fix           | The lesson needs about 6 clicks; bar colours unlabelled                                 | 3 panels: filling, compacted, wrong answer                                     |
| context-and-memory   | 1   | IsolationLadder      | fix           | Picture clipped (title lost); column heads squeezed                                     | Full table, crop fixed                                                         |
| around-the-model     | 0   | AgentLoop            | rework        | A grid of roles with no loop; does not match AgentTrace; names products                 | Static loop diagram                                                            |
| around-the-model     | 1   | ToolGate             | keep          | Prints one command; the bar says "approve", the code says `ask_human`                   | Table of all 4 commands at 0.9                                                 |
| around-the-model     | 2   | DecisionHeads (Eng)  | keep          | A code line is cut off                                                                  | As is                                                                          |
| agents-at-work       | 0   | HorizonExplorer      | rework        | See section 2, item 4                                                                   | Paired 50%/80% dots                                                            |
| agent-failures       | 0   | SpotFailure          | fix           | The answer is never stated; the instruction leaks into print; the marker is red only    | Line 6 flagged, with the explanation                                           |
| prompt-injection     | 0   | InjectionLab         | rework        | 9 controls and no presets; picture clipped                                              | 2–3 scenario panels matching the prose                                         |
| prompt-injection     | 1   | DualLlm (Eng)        | keep          | None                                                                                    | As is                                                                          |
| agents-permissions   | 0   | ApprovalQueue        | rework        | See section 2, item 3; prints rows 1–8 only                                             | 2 panels: rows 20–24 with the bad row, then the sandbox verdict                |
| agents-permissions   | 1   | SandboxWalls (Eng)   | keep, promote | The chapter's essence is hidden in an Engineer box                                      | As is                                                                          |
| supply-chain         | 0   | InstallRoulette      | fix           | No prediction step; prints nothing checked                                              | All four packages checked                                                      |
| your-data            | 0   | DataPath             | fix           | Prints one tier; mixes vendors                                                          | Tier comparison table                                                          |
| patch-gap            | 0   | PatchGap             | fix           | Two scales make "both rise" the message; not `data-static`; hover hint prints           | As is, plus `data-static`                                                      |
| judging-claims       | 0   | BaseRate             | fix           | See section 2, item 2                                                                   | 2 panels: weak detector at 10%, and 90/1 at 1%                                 |
| frontier             | 0   | Diffusion            | fix           | Starts blank                                                                            | Pass 2 or 3                                                                    |
| frontier             | 1   | FrontierMatrix (Eng) | keep, promote | The chapter's essence is in an Engineer box; its legend is outside the picture          | As is                                                                          |

## 4. Missing figures

All three model families flagged the first two:

- **how-we-got-here**: a timeline of the six turning points, each linked to its chapter.
- **wrap-up**: a one-page system map, with the model in the centre marked "can be fooled", surrounded by the walls outside it (narrow access, sandbox and egress, independent checks, human approval for irreversible steps, undo).
- **inside-the-stack**: quantisation, the same 70B model at 16, 8 and 4 bits (about 140, 70 and 35 GB) against laptop memory. This is half the chapter.
- **generating**: a timeline from pause to stream, with the hidden thinking tokens.
- **context-and-memory**: retrieval as a pipeline (chunk, embed, search with a permission filter, paste onto the desk), and memory as a text file pasted back in.
- **agents-at-work**: a spectrum of how quickly and precisely the world answers back (unit test, compiler, browser, "make it welcoming"). This is the chapter's first goal.
- **strengths-and-limits**: a strength/weakness table with the mechanism behind each.
- **start-here**: a three-strip figure for reading, apprenticeship and practice.

## 5. Other interactive pieces in print

Reviewer finding, from reading `build-book.py` and `book/book.lua`:

- **Quiz** prints fine: lettered options and an "Answer" link to the back of the book.
- **Debate** prints fine.
- **Claim**: the text stays and the sources become notes with "Checked Mon YYYY". The site's freshness fade is lost, but `wrap-up.mdx:72` still describes it (S4).
- **Engineer boxes** print open, labelled "Engineer depth". That buries two essence figures there (SandboxWalls, FrontierMatrix), which should move into the main text.
- **Term**: links to the back-of-book glossary. Not checked whether the PDF marks these words visibly.
- **AutocompleteTable** is a plain table and prints as one.
- LegalDraft and HeroPipeline are used only on the home and legal pages, so they are not in the book.

## 6. How to make print pictures

**Use `<WebOnly>` inside demos as well.** The component already exists, its `book="…"` text is already supported, and `build-book.py` already removes `.web-only` from prose. Demo panels are screenshots of the site, so the only missing piece is one CSS rule that `book-shots.mjs` injects next to its existing overrides: `.demo .web-only{display:none!important} .demo .book-only[hidden]{display:revert!important}`. Then the author wraps panel hints in the component, the same way as in prose:
- `<WebOnly book="Weights for the word 'it'.">Click any word.</WebOnly>`
- `<WebOnly>` around a button row.

This takes care of S3 and the dead controls, with no new concept. Two gaps remain:
- Text that `demos.js` writes at runtime, such as the verdicts and NextWord's tally, needs the `web-only` class set in the script.
- The print *state* still needs `data-print` (item 2 below).

All three model families recommend the same approach. Do not hand-draw a static copy of a live demo: it drifts away from the demo with every monthly update.

1. **Fix the pipeline.**
   - Full-page clip.
   - Require `data-title` on every `.demo`.
   - Add `data-static` to PatchGap.
   - Shoot at about 480 px wide, so type prints at about body size.
   - Hide controls and hints with `<WebOnly>` (above), rather than a new class.
2. **Add `data-print` on the component: up to three states, each a short list of actions.** Examples: click `Next` 6 times; set `#temp` to 0.1; click `[data-word=6]`.
   - `book-shots.mjs` already drives pages.
   - It writes one PNG per state, and `build-book.py` sets them as sub-figures of one figure.
   - The book build fails when an action's selector no longer matches.
   - This covers about 25 demos.
3. **A print layout of the same data** in the component (a `book-only` block next to the web-only interactive part), for the few demos whose states don't add up to a picture: TrainingStages as a table, HorizonExplorer as paired dots, ApprovalQueue condensed, DataPath as a tier table, AgentTrace as a transcript.
4. **New static SVG figures** only where a chapter has no demo (section 4).

Later in the same pull request: the KvCache 128k step became a what-if (Llama 3 70B's window is 8,192 tokens), print states that pick by position check their target, and the stages and agent-session tables print a shorter version at about 8–9 pt.
