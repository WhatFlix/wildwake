# Your wallet's story

A tile on Today, **Your story**, opens the main Solana wallet's story as a sheet: a few cards to tap through, made
from the activity SEB has already saved. It's for fun and for seeing a wallet's habits at a glance, and it's made to
be shown: the last card makes a picture to share, with no amounts on it at all.

## What it reads

- **Only what's saved.** The main Solana wallet's transactions as its syncs saved them (the newest 5,000 at most), and
  its saved holdings as the account sees them, so a token the account excluded is left out. Nothing is asked of Helius
  or any other provider, not even for a price. The one figure from outside is SOL's price, to say what the fees paid
  come to at today's price: a DEX Screener quote the live counter already has (`live_value.cached_quote`), up to 15
  minutes old. Without one, the fees are in SOL only.
- **The person's own time zone.** The page sends the device's time zone ("Europe/London"), so the busiest day, the
  busiest day of the week and the hours are the person's own. Anything that isn't a time zone is read as UTC.
- **By exact mint.** A coin is known by its mint, never its ticker, so a coin borrowing a well-known name is another
  coin. Native and wrapped SOL are one coin. Wrapped SOL moved between other accounts on a swap's way (direction
  `OTHER`) isn't the wallet's.
- **Rent isn't SOL moved.** An account's rent, put down when it's opened and given back when it's closed, is always a
  whole number of 6,960 lamports ((128 + its size in bytes) x 6,960): 0.00203928 SOL for a token account. A native
  movement of that kind, up to 0.05 SOL, is rent, and so is anything under 0.001 SOL; neither counts as moving SOL, so
  a rent refund never dates the wallet's SOL.

## The cards

| Card | What it says |
|---|---|
| **Your wallet's story** | A title for the wallet, the fact behind it, and how many transactions the story is made from, from when to when. |
| **Active since** | The first transaction SEB has saved, how many there are and on how many days, and the busiest day. |
| **Swaps** | How many, and where they were made (Jupiter, Raydium, Orca…, by Helius's name for each), as bars with their shares. Otherwise, that the wallet only sent and received coins. Transfers in and out besides, counted from the coins the wallet moved, rent left out: one that sends and receives counts as each. |
| **Your rhythm** | The busiest day of the week, the hours of the day as 24 bars, and how many transactions came after 10pm or before 9am. |
| **Coins** | How many coins it has touched and how many it still holds, the coin it swapped into most (money such as SOL and USDC aside), and the first coin in its history. |
| **Held the longest** | Of the coins held now with a saved value of at least a dollar, stablecoins aside, the one that first came in earliest, and how long ago. |
| **Network fees** | The fees the wallet paid, in SOL, and about how much each; beside them, what that comes to at today's SOL price. |
| **Your wallet today** | Its three largest holdings as shares of its saved value, never amounts. A coin held without a saved price isn't in the shares, so the card says so and names it: "1 coin has no saved price, so it isn't in these shares: WIF." A coin borrowing another held coin's symbol is named with its mint too. |
| **Share your story** | Makes the picture: the title and up to four facts (active since, transactions and swaps, the main place it swaps, coins touched), and SEB's address. It's shared with the phone's own share sheet where there is one, or saved. |

A card with nothing to say isn't shown. Next and Back are 44 pixels, and the arrow keys and a swipe across the card
move through the story too. With reduced motion the cards change without moving.

**The titles**, the first that fits: "The *Jupiter* regular" (20 swaps or more, 60% of them in one place), "The
explorer" (30 coins or more), "The night owl" (20 transactions or more, 35% between 10pm and 5am), "The early bird"
(the same, between 5am and 9am), "The patient holder" (three months or more, with three swaps or fewer), and otherwise
"The steady hand". A title is a bit of fun about activity, never a judgement and never advice.

## Honest about what's there

- A story covers only the activity SEB has saved. While older activity hasn't finished loading, the story says
  "this is the story so far", its start is "Active since at least", the longest-held coin's time is "or more", and it
  names no first coin. A wallet with 5,000 saved transactions or more is the story so far too, whatever the sync says,
  since a story reads only the newest 5,000.
- A wallet with no saved activity asks for a sync. One with no wallet has no tile.
- It never shows a balance's change, a profit or a forecast. The shares are of saved values, labelled as such, and
  name the coins without a price that they leave out.
- **Discreet mode** hides the fees' amounts, in SOL and in dollars, as it hides a holding's: the SOL amounts are set
  apart (`.story-sol`, masked by `static/discreet.js`). Counts and shares stay readable.

## Cost

None from providers: it reads the account's own saved records. `GET /api/story` needs sign-in and answers at most 10
times a minute per account. The page reads it once when the sheet opens, and again only after ten minutes, or at once
after a token is excluded or brought back, or a sync: what it read before is forgotten, and an answer still on its way
for the old selection is never shown.

## Files and tests

| File | What it does |
|---|---|
| `wallet_story.py` | The story's facts from the saved activity and holdings. |
| `app.py` | `GET /api/story`, for the account's main Solana wallet. |
| `static/story.js`, `static/story.css` | The sheet: the cards in words, the bars and hours, moving through them, and the picture. |
| `templates/index_v32.html`, `static/icons.js` | The section and Today's tile, with its drawn icon. |
| `test_wallet_story.py` | The span and rhythm in the person's time zone (and UTC for anything else), swaps and where, coins by exact mint (a fake BONK is another coin; native and wrapped SOL are one), the longest held, fees, the largest holdings as shares with the coins without a price named, rent and other accounts' wrapped SOL never counted as the wallet's SOL, the story so far while history loads or at 5,000 transactions, each title, empty or bad records, and the route: nothing read from any provider (every outside request, and a price fetch, fails the test), today's price only from a recent quote already there, exclusions kept, no wallet or no sync, sign-in and its limit. |
| `test_wallet_story.cjs` | The titles and their facts, every card's words with counts that agree and none of buy, sell, should, profit or gain, the story so far, the coins without a price named, the SOL amounts set apart for discreet mode, and the picture, which never carries an amount. |
| `test_wallet_story_browser.cjs` | In the real page, at phone and desktop sizes: Today's tile opening the story, Next, Back, the arrow keys and a swipe, the bars and the hours, the picture saved as a PNG, a wallet never synced or still loading, no second read soon after, a changed token selection forgetting what was read (and an answer for the old one never shown), and discreet mode hiding the fees' amounts while their counts stay. |
