# One spelling

SEB writes British English, as its screens already do: "colour", "prioritise", "realised profit", "Notification centre",
"cancelled". A few sentences from the server still used American spellings:

| Where | Before | After |
|---|---|---|
| Portfolio check and the Insights page, how it was worked out | "Colors describe research conditions, not probabilities of profit." | "Colours describe …" |
| A rough month, cancelling a report that has started | "Only queued reports can be canceled" | "… cancelled" |
| A rough month, the report's assumptions | "No rebalancing, fees, taxes, liquidation or execution liquidity is modeled." | "… is modelled." |
| A rough month, a report in the history | "CANCELED · 30 days · …", "QUEUED · 30 days · …" | "Cancelled · 30 days · …", "Queued · 30 days · …" |
| An Ethereum or Base wallet in Money, what it covers | "Extra tokens and finalized transfers are checked within limits; …" | "… finalised transfers …" |
| An Ethereum or Base wallet's activity | "Finalized activity could not be checked just now", "… finalized head …", "Recent unfinalized transfers …" | "Finalised …", "… finalised head …", "Recent unfinalised transfers …" |
| A ladder, a rung's expiry check and the position monitor's note | "… an expired ladder cannot authorize entries.", "A pump alert never authorizes an entry." | "… cannot authorise entries.", "… never authorises an entry." |

Three messages SEB raises but never shows change too, so the check below has nothing to excuse: the research worker's
"No modelled starting value" and "No modelled portfolio or watchlist exposure" (a failed report says only that it
failed) and "Finalised block unavailable", which the activity note above replaces.

A word that is data rather than a sentence keeps its spelling: Stripe's "canceled" status as SEB stores it, a research
report's `CANCELED` status, and Ethereum's "finalized" block, which is what SEB asks a node for. So does code: a style's
`color`, an option's `behavior`. Where SEB shows such a word, it says it in its own words: the report history writes a
report's status in sentence case, and a cancelled one as "Cancelled".

## Checks

`test_spelling.py` fails if a sentence SEB writes spells one of these words the American way: "color", "behavior",
"favorite", "center", "gray", "catalog", "defense", "fulfill", "enroll", any "-ize" or "-yze" word ("prioritize",
"authorized", "analyze") but one British English spells with a "z" too ("size", "prize", "seize"), and "canceled",
"labeled", "modeled" and "traveling", with their single "l". Each counts in every form British English doesn't share
("colorful", "catalogs", "labelers", "cancelable", "enrollment"), though not in one it spells the same ("fulfilled",
"enrolled").
- On the server, it reads every string of two or more words in the app's Python, leaving out docstrings, database
  queries (a statement such as `SELECT … FROM` or `UPDATE … SET`, in capitals or in lower case, though an instruction
  that names a keyword, "Type DELETE to confirm", and a sentence shaped like one, "Select your colour from the list",
  are sentences) and log lines. An f-string is read whole, and so are strings joined with `+` and strings made with `%`,
  `format()`, `format_map()` or `join()`, each part between standing in for what it will hold and each value they are
  given in its place: `f"Choose {name} colour"`, `"Your " + name + " colour"`, `"Choose {}".format("colour")`,
  `"Choose %s" % "colour"` and `" ".join(["Choose", "colour"])` are each one sentence, and a join's separator stands
  between the items of a list it is given by name (`" or ".join(names)` reads "… or …"). A choice inside one holds each
  text it may be, side by side (`f"Mode: {'light' if on else 'dark'}"` reads "Mode: light/dark"), though a choice of one
  word on its own is still one word. On `main` it finds the twelve spellings above.
- In the pages, their scripts and their stylesheets it reads what a person reads, as a browser would, not line by line:
  the templates, the scripts and stylesheets in `static/` and the native app's own fallback pages in `mobile/www/`.
  - In markup, the text between tags is words however it is laid out, across lines included, and so are the attributes a
    person reads: a tooltip, a label, a description or a role read aloud, a slider's value text, a placeholder, a
    sheet's title and blurb, a quick question (`data-question`), which a tap shows as the person's message, an attribute
    a stylesheet shows through a pseudo-element's content (`content: attr(data-hint)`), wherever it is set, and the
    value a text field or a button input shows. A class, an id or a style is code, and so are the value of a hidden,
    number or choice field and any other data attribute. An inline handler (`onclick="…"`) and a `javascript:` address
    are scripts, read as below. What a template prints is read too: every branch of it
    (`{{ 'Page not found' if … else 'Something went wrong' }}`), a fallback's text (`default('None yet')`), a format's
    values (`'%s mode'|format(kind)`), what a join puts between its items, a replacement's new text, the end a
    truncation adds, and the text a `{% set %}` puts aside to print later, unless it looks like code, as a class it
    picks does. A value it compares with, a key it looks up (`labels['center']`, `labels.get('center')`, a join's
    `attribute=`), the text a replacement looks for and any other call's argument are not printed, so they are not read.
  - A script's strings are found whole: a template across lines too, its `${…}` parts standing in for what they will
    hold, past comments and regular expressions.
  - Strings joined with `+` are read as the one string they make (`'Your ' + name + ' colour'`), each part between
    them standing in for what it will hold.
  - A string holding markup is read as markup.
  - A stylesheet, on its own or in a page's `<style>`, is code, but for what it shows itself: each quoted part of a
    pseudo-element's `content` ("Next · ", `content: "Test · "`) is words, and so is each quoted part of a custom
    property such content shows (`content: var(--label)`), wherever it is set: in a stylesheet, in a `style` attribute
    or by a script's `setProperty`. Its escapes (`"\2713"`) and comments are not, and its names are read in any case, as
    a browser reads them (`CONTENT:`, `ATTR(…)`).
  - Where a string goes decides what it is, whatever it looks like. Given to an element's text or markup, a tooltip, a
    label read aloud, a placeholder, another attribute a person reads, one of the browser's dialogs or a canvas's text
    (`el.textContent = 'gray'`, `el.innerHTML = 'gray'`, `setAttribute('aria-label', …)`, `el.ariaValueText = …`,
    `el.dataset.question = …`, `confirm(…)`, `ctx.fillText('gray', x, y)`) it is words, and so is what a compound
    assignment adds (`status.textContent += ' canceled'`). Given to a class, an id, a style, a selector, an address or
    any other data attribute (`el.className = …`, `classList.add(…)`, `querySelector(…)`, `img.src = …`, `fetch(…)`,
    `el.dataset.title = …`) it is code, and so are a value the script compares with (`kind === 'gray'`) and a key it
    looks up (`labels['center']`). A property named in square brackets is the one named with a dot
    (`el['textContent'] = 'gray'`). What a template's `${…}` prints, and what a bracket gives, goes where the template
    or the bracket goes (``el.textContent = `${dim ? 'gray' : 'grey'}` ``, `el.textContent = (dim ? 'gray' : 'grey')`).
    In markup a script builds, what a `${…}` prints between tags is text, and inside a tag it goes to an attribute:
    words in one a person reads (`title="${…}"`, a text field's or a button's `value="${…}"`), code in a class or any
    other (`class="${…}"`, a bare `${on ? 'selected' : ''}`). A function whose result is shown is most likely given what
    it shows, so its arguments are words, one plain word included (`el.textContent = String('gray')`,
    `fmt(n, 'canceled')`), unless they look like code, as a class name given to a helper that builds an element does. A
    method's arguments keep the rule below, since a method is often given a key or a pattern it looks for
    (`labels.get('center')`, `name.replace('color', …)`). The exception is a method that puts text on the page
    (`box.append('gray')`, `prepend`, `replaceChildren`, `insertAdjacentText`): its own strings are read as a shown
    function's are, unless it is plainly a query's, a header's or form data's (`params.append('color', …)`). A call
    inside it usually builds an element (`box.append(node('p', text, 'helper'))`), so that call's arguments keep their
    own rule.
  - Any other string is words unless all of it is code: a style's declarations (`color: #fff; padding: 4px`), a
    selector (`#asset-catalog .asset-interest`), an address (`/api/color-options`, `images/gray.svg`, `https://…`),
    one lowercase name (`center`) or class names, at least one of them with a hyphen or a digit (`mv-card mv-center`).
    Plain lowercase words (`'favorite color'`) are words. Joined strings are code if they are as a whole
    (`'mv-card mv-' + state`) or piece by piece. A field's value (`el.value = …`, `setAttribute('value', …)`) is read
    this way too, since a script can't tell a text field from a hidden one.

  So "Colors: red", "Your favorite (if any)", "Use color-coded labels", a note that runs over several lines and
  `' color'` at the end of a joined sentence are all read. There it finds none on `main`.
- Two more tests check the scan itself, both ways: it reads a page as a browser does and the server's sentences
  whole, and it leaves code alone.
