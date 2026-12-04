# One voice: how Wildwake writes its words

Everything the game says is written the way people write.

- **Sentence case.** "Fly a new galaxy", "Call off the mission", "Sound on". No capitals for emphasis and no Title
  Case headings. The small eyebrow label above a heading is set in spaced capitals by the stylesheet; the markup says
  it in sentence case.
- **Plain words.** Say what happened and what to do next: "Arrived at Tharaos. Stormy · Bear siege · wind force 6.4."
  No jargon, no codes, and nothing a player would have to look up.
- **Counts that agree.** "1 shield", "2 shields"; "1 system's storm grew", "2 systems' storms grew".
- **Say when something can't be done, and why.** "Nothing to dig: this vein was dug in the last 20 hours, or the store
  is full." Never a bare "Error".
- **Missing is never calm.** A star whose weather can't be read is "Uncharted", never "Calm" and never a blank.
- **The crew and the logbook** are dry, warm and short. Each speaker keeps their own voice (`docs/WILDWAKE.md`, "The
  story").
- **Points only.** No line names money or a price, or tells anyone to buy, sell or hold anything (`AGENTS.md`, rules 1
  and 2). `test_keys_story.cjs` and `test_keys_heart.cjs` check every story line.
- **Times** are said as a person would: "today at 3:45 PM".

Spelling is in `docs/SPELLING.md`.
