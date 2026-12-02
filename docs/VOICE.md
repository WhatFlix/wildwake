# One voice: how the interface writes its words

SEB's screens are written in sentence case, the way people write: "Sync my wallet", "Show my balance", "Value history".
Older sheets still shouted in capitals ("LOAD PAST TRANSACTIONS", "SIGN OUT EVERYWHERE", "NOTHING TO REVIEW") and
used Title Case headings ("Tell Us What Broke", "Account Security Centre"). They now speak like the rest of the app.

| Kind | Before | After |
|---|---|---|
| Buttons | LOAD PAST TRANSACTIONS · SCAN PUBLIC WALLET · EXPORT MY DATA · SIGN OUT EVERYWHERE · SEND FEEDBACK · SAVE ALERT RULES · MANAGE BILLING · CONTINUE TO CHECKOUT · MARK READ · DISMISS · CLEAR · SEB WATCHLIST · CORE · SOLANA · DEFI · IMPORT 3 CONFIRMED SWAPS · DELETE | Load past transactions · Scan public wallet · Export my data · Sign out everywhere · Send feedback · Save alert rules · Manage billing · Continue to checkout · Mark read · Dismiss · Clear · SEB watchlist · Core · Solana · DeFi · Import 3 confirmed swaps · Delete |
| Buttons while working | LOADING PAST TRANSACTIONS… · SCANNING HISTORY… · TRY AGAIN · LOAD AGAIN · SYNC AGAIN | Loading past transactions… · Scanning history… · Try again · Load again · Sync again |
| Statuses | NOT LOADED · READ ONLY · ALL SET · 3 OF 4 DONE · COMPLETE · SIGNED IN · PROTECTED · 0 UNREAD · NOTHING TO REVIEW · PRICED HOLDINGS · PRICE NEEDED · SUBSCRIPTIONS NOT OPEN · FREE · ACTIVE · PRO · TRIALING · DECISION UNREVIEWED · 0 Trades | Not loaded · Read only · All set · 3 of 4 done · Complete · Signed in · Protected · 0 unread · Nothing to review · Priced holdings · Price needed · Subscriptions not open · Free · active · Pro · trial · Decision not reviewed · 0 trades |
| Research statuses | STRONG SETUP · TRIGGERED · MONITORING · OFFLINE (coins worth a closer look) · MANUAL · WAIT (money to invest) · 2 RESEARCH SHORTLIST · FREE plan · VERIFIED · RESEARCH CANDIDATE · NO LINK DETECTED (wallets to research) · WAIT · WATCH · INVESTIGATE (wallet evidence) · 3/4 LIVE (cross-wallet radar) · WAIT · BUY · INVALIDATED (your next step) · READY · WAITING (its entry checks) | Strong setup · Triggered · Monitoring · Offline · Manual · Waiting for evidence · 2 shortlisted · Free plan · Verified · Research candidate · No link detected · Wait · Watch · Investigate · 3 of 4 live · Wait · Research candidate · Invalidated · Ready · Waiting |
| Headings | Import Wallet History · Your SEB COMMAND Profile · Account Security Centre · Tell Us What Broke · Alerts Inbox · Cross-Wallet Radar | Import wallet history · Your SEB Command profile · Account security · Tell us what broke · Alerts inbox · Cross-wallet radar |
| Research pages | MIXED · UPWARD · DOWNWARD · UNAVAILABLE (the War Room's backdrop) · EXCEPTIONAL ALIGNMENT · REVIEW · WATCH · WAIT · STALE / INCOMPLETE · NO COVERAGE (its coins) · READY · BUY · QUALIFYING · WAIT · INVALIDATED · INVALIDATED · EXECUTED · WAIT (a ladder's rungs) · execution_quote: ready (a rung's checks) · Within your chosen limits · Wait / check (Insights' lights) | Mixed · Upward · Downward · Unavailable · Exceptional alignment · Review · Watch · Wait · Old or incomplete · No coverage · Ready · research candidate · Price reached · waiting on its checks · Invalidated · Filled · Executable quote and impact: ready · Within your limits · Wait or check (as on Today) |

It covers every Money, Account and Explore sheet a customer can open, including what their scripts write (the plan's
badge and checkout button, each alert's buttons, the history scan's import button, the journal, wallet research's
shortlist and the wallet evidence and cross-wallet radar statuses), and the setup that Account's "Change my setup"
reopens (its coin presets). A status whose feed can't be read says "Unavailable" rather than "Loading" for good.
That includes Account's Setup and Security, on their sheets and tiles, and Plan on its sheet: with their feed down,
they said "Loading" or "Checking" for good. Each says it couldn't be read ("Your setup couldn't be checked just now.
It's checked again each time you open this."), and opening it reads it again: Security now does so too, as Setup and
Plan already did. Once it can be read, the error it showed goes; a message written there since, such as a checkout's,
stays. Reads can overlap (the page's first read may still be on its way when the sheet opens), and an older read that
lands after a newer one is dropped, so it can't undo what the newer one said. Wallets to research says "Unavailable"
beside its note that the evidence couldn't be refreshed. A status that has already been read keeps what it last said.

Explore's Smart money (the cross-wallet radar) works the same way. When its feed can't be read it says "Unavailable" and
"Smart money couldn't be read just now. It's read again each time you open this.", and opening it reads the feed again.
Before, it said so until the page was reloaded. Once it has read the feed, a failed read keeps what it showed and says
so ("What it last read is shown"), and a read that lands after a newer one is dropped.

**What keeps capitals:**
- Small eyebrow labels above a heading. The stylesheet sets them in spaced capitals; the markup can say them either way.
- Tickers (SOL, USDC).
- The owner's operations consoles and the Console, which keep their terminal style.
- The phrase typed to confirm deleting an account ("DELETE MY ACCOUNT"), which is something to type, not a label.

## The account card under More detail

Under Today's "More detail & compare with my last visit", the card that says what the account's saved copy holds
showed stand-ins before it had read anything: "OWNER", "FOUNDER" and "1" wallet, which read as the account's own. Once
read, it wrote the name in capitals ("SEBBTHOMPSON") and its states as codes ("DURABLE", "OFFLINE CACHE", "READY").
It now shows a dash for anything it hasn't read, the name as it was written, the plan by its name ("Founder", "Pro"),
"Saved" or "Offline copy", and "Not yet" for a copy never synced. The intelligence scan button above it reads "Run
intelligence scan". `test_experience_browser.cjs` ("the account card under More detail says what it read in words…")
draws the card before and after a read, without a name, plan or wallet list, and offline; it fails on the previous
version.

## Rows say what happened

The rows the wallet's history writes in Money said what the records hold: a trade's side in capitals, a source's code,
a date as the computer writes it and a cost's state as a code ("BUY SOL · 2 · 2026-10-01 · JUPITER",
"TRANSFER · SYSTEM_PROGRAM · unknown"). They now say what happened:

| Row | Before | After |
|---|---|---|
| A swap ready to import | BUY SOL · 2 · 2026-10-01 · JUPITER | Bought SOL · 2 SOL · Oct 1 · Jupiter |
| A trade in the journal | BUY SOL · 2 at $150.00 · 2026-10-01 | Bought SOL · 2 at $150.00 · Oct 1 |
| Activity that needs a look | TRANSFER · SYSTEM_PROGRAM · unknown · … · 2026-10-03 | Transfer · System program · Cost unknown · … · Oct 3 at 4:12 PM |

- A side is Bought, Sold or Swapped (and Buy or Sell in the journal's form). A source is said as a name ("Jupiter", "System program"; "Source unknown" when
  there is none). A kind is Swap, Transfer, Staking, Liquidity or Other activity.
- What is known of the cost: Cost known, Cost unknown, Cost carried over, Cost unchanged, Cost needs matching, or No
  cost to track.
- A day typed without a time ("2026-10-01") is said as that day ("Oct 1", with its year in another year), never moved
  by the time zone. A recorded moment is said by `static/when.js` ("Oct 3 at 4:12 PM") and said again when the day
  turns.
- Why activity needs a look is said without accounting terms (`historical_accounting.py`). For example, "A transfer is
  not a purchase or a profit. What was paid for coins that arrive has to come from where they were before." replaces
  "Transfer is not treated as a purchase or profit; incoming basis must be carried from its source.", and "Saved, but
  left out of profit and loss until SEB knows what this kind of activity does." replaces "Activity is stored but
  excluded from accounting until its protocol semantics are verified."
- The journal's profit and loss: before a first trade it says "No trades yet" and "None yet", not "+$0 P/L". After
  trades that made neither a profit nor a loss it says "$0.00 P/L", without a plus. A gain has a plus and a loss a true
  minus ("+$12.00", "−$12.00"). The same holds for each open position's unrealised P/L and the accounting report's
  realised P/L, which use the same formatter.

## Checks

- `test_command_screens_browser.cjs` ("the sheets speak like the rest of the app…") reads every button, status and
  heading in the Money, Account and Explore sheets of the real page (with the cash plan's results), and in the setup
  that "Change my setup" reopens. It requires none to be written in capitals, tickers aside. On `main` it finds 41. It
  then has the page's own scripts draw a history scan with swaps to import, a journal with trades in it, and wallet
  research's shortlist, and fail to read the wallet evidence and cross-wallet radar feeds; it reads the buttons,
  decision lines, count, shortlist, plan and statuses they write.
- `test_command_screens_browser.cjs` ("Account says when its setup, security and plan cannot be read…") fails all three
  feeds: each says "Unavailable" on its sheet, as do the Setup and Security tiles. Once the feeds are back, opening
  Security and then Plan reads each again, and neither keeps the error it showed, while a checkout message written
  since stays. A second test holds each feed's first read until the sheet's newer read has succeeded, then fails it:
  neither sheet shows the error. With the discovery feed down, Wallets to research says "Unavailable" too. Both fail
  on the previous version, which said "Loading" and "Checking".
- `test_command_screens_browser.cjs` ("Smart money says when its feed can't be read…") fails the feed twice, then
  opens Smart money with it back: the error goes and the radar shows. A later failure keeps the radar and says so, and
  a page read held back until a newer read has shown changes nothing when it fails. It fails on the previous version,
  which never read the feed again.
- `test_labs_browser.cjs` draws an unread and a read alert: their buttons say "Mark read", "Mark unread" and "Dismiss".
  `test_mobile_browser.cjs` reads the plan's checkout button ("Continue to test checkout", or "Subscriptions not open")
  and its badge once the plan has loaded: "Free · active", "Pro · trial", "Pro · payment due", "Founder".
- `test_command_screens_browser.cjs` reads the swap ready to import and the journal's trades: "Bought SOL", "2 SOL · Oct 1 ·
  Jupiter", with no "BUY", "JUPITER" or "2026-10-01" left. Its two trades that broke even read "$0.00 P/L" (it read
  "+$0.00 P/L" before), and a journal with no trades reads "No trades yet" and "None yet". `test_experience_browser.cjs` draws activity that needs a
  look: "Transfer · System program", "Cost unknown", its time in plain words, and no code or capitals.
  `test_historical_accounting.py` checks that each kind of activity explains itself without accounting terms. Each
  fails on the previous version.
- The tests that read these words now expect them in sentence case: `test_command_screens_browser.cjs`,
  `test_experience_browser.cjs`, `test_mobile_browser.cjs`, `test_labs_browser.cjs` and `test_real_portfolio.cjs`.

## The market regime

The market regime card on Today says its reading in words: "Upward", "Downward" or "Mixed" (it said "UPWARD", "DOWNWARD"
or "MIXED"), with "Low", "Medium" or "High" confidence, and a score below zero with a true minus ("−35.0", not "-35.0").
The code still picks the badge's colour. `test_money_visuals_browser.cjs` ("the market regime says its reading in
words…") draws all three and fails on the previous version.
