# Lorcove: Fun designs

**Status on 11 December 2026:** fourteen Fun designs are built and tested on this PC. **Nothing here is deployed.** As with the rest of Lorcove, going live waits for the owner's go-ahead ([HANDOFF.md](HANDOFF.md)).

Live address: `fun.lorcove.com/<name>/surprise`. On this PC: `http://localhost/lorcove/fun/<name>/surprise`. Use http locally, even though the editor shows https.

---

## 1. What a Fun page is

A Fun page is a short game for two people. There is no film and no pages to scroll.

**The creator fills in:**
- her name and his name;
- **who sends it**, her or him. The other person is the guest;
- three photos of her and three of him;
- with Premium, the reel at the end: their photos and three videos. The design starts with three of its own clips, which can be swapped;
- on the Know-Me Show only: the sender's own five answers.

**The guest gets one link.** Messenger and Facebook show the page's own picture, which is the sender's photo inside the design's scene with "**Paolo sent a magic ✨**". The title says the same. In Link › Show the names here, the creator can hide the names. The title and description then name nobody, and the link shows the design's own picture, which has no names.

**What the guest chooses goes back to the creator.** The creator sees:
- one row per play-through, in the editor and in My studio › the page › Answers;
- an email for each play-through when the page belongs to an account (at most 12 a day for one page).

**How answers are stored:**
- The server keeps only the answers that game takes, and cleans them.
- A retry, or a later step of the same play-through, updates the same row. Date Night sends the yes at once and the plan when it is done. Flowers for You adds the kiss.
- On the Know-Me Show, the server counts the score itself, against the sender's own answers. The score the page sends is only a fallback.

### Free and Premium

| | Free | Premium |
|---|---|---|
| Names, who sends it, the whole game with every scene | ✓ | ✓ |
| Photos of your own | 3 of her and 3 of him. Each upload unlocks after a few short pages with ads | 3 of her and 3 of him, no pages with ads |
| The reel at the end: their photos and videos (three built-in clips to start with, which can be swapped) | — | ✓, when the creator turns it on |
| The Know-Me Show's five answers | ✓ | ✓ |
| The words (lines, question, prize, last message) and the music | The design's own | Your own |

No plan has a free trial.

**The reel is Premium.** It used to play at the end of every game, and the owner found it frustrating on Free. Now it is a section (`reel`) that is off until a Premium creator turns it on. Without it, each game goes straight from its last scene to the last words (`ctx.reel` in `kit.js`).

On a Free link, the end of the game shows the small "Make one for your person" card. It covers the lower half of a phone screen, so every game moves its last words above it.

---

## 2. The fourteen designs

Each design has its own scenes, look, cover, music, link picture and gallery card.

| Design | Game | What happens | What the creator receives (example) | Music |
|---|---|---|---|---|
| **Flowers for You** | `flowers` | The sender's photo pops up: "Hi babe, flowers for you." Taking them is easy. The no button runs away from the finger. A kiss can be sent back. | Bea took your flowers 💐 after trying to say no 3 times and sent you a kiss 😘 | Plucked strings (`music-bloom`) |
| **Date Night** | `date` | A film premiere starring the two of them. After the yes, they plan the date together: the day and time on a sky dial, the place on swipe cards, the food on a wheel, where to meet, and a note. | Bea said yes to a date 🎬: Sat, Dec 12 at 7:30 PM · Samgyup + Movie night · Ramen · Pick me up at home · "Wear the blue shirt" | Brushed jazz (`music-premiere`) |
| **Kilig Knockout** | `knockout` | Her corner and his corner, three rounds. Tap to punch, dodge the pinch, and save up for the kiss attack. The loser pays up. | Bea won the fight 2–1 🥊 · 41 punches · 2 kiss attacks · 6 dodges | Arena drums (`music-arena`) |
| **Love Claw** | `claw` | A claw machine full of love coupons. The grand prize is a plush heart with the sender's face on it. Three tokens, and the claw is rigged for love. The guest opens every prize and picks the coupon to use first. | Bea won you in the claw machine 🧸 + One free hug, Date on me · wants to use "Date on me" first 🍽️ | Arcade bleeps and bass (`music-arcade`) |
| **The Know-Me Show** | `quiz` | A TV game show about the sender, with the guest as tonight's contestant: five questions, 15 seconds each, two lifelines (cut two, crowd vote), points and streaks. Then a results board, the right answers, the prize and a certificate. | Bea knows you 3/5 📺 · 499 points · missed your comfort food, who fell first | The studio band (`music-gameshow`) |
| **Treat Ko!** | `treat` | Dinner by candlelight and three silver cloches. The guest has to find the garlic butter shrimp; the other two hide a frog in a bib and a bowl of kibble. Then the guest orders for real, up to three cravings and a note, and the bill says the sender paid. | Bea wants Samgyup · Milk tea tonight 🍽️ · "extra rice please" · found the shrimp once 🍤 | Candlelit bossa nova (`music-dinner`) |
| **Sorry Na?** | `sorry` | A rainy night, and someone at the window holding cardboard signs. Wipe the fog, say how upset you are (the weather listens), take the peace offerings, mend the heart with gold, and pinky promise. | Bea forgave you 🌈 "Bati na" · was tampo · took milk tea, flowers, dinner · said "kulang pa" 2 times | Rainy-night piano (`music-rain`) |
| **Fly With Me** | `flight` | A night flight for two. On the departures board the guest is paged to Gate 14, where the sender holds a welcome sign; "Miss the flight" runs away. Then check-in: the day and time on split-flap boards, the place on the destination board, a seat (every seat is taken except the window next to the sender) and where to meet on yellow airport signs. The sender hands over a boarding pass with all of it on it. Then take-off past the window, their photos and clips as the in-flight movie, and a round ink stamp in their passport on landing. | Bea booked a flight with you ✈️ · Sat, Dec 12 at 8:45 PM · Samgyup · The café by the park · "Window seat, I want the view 😘" · tried to miss the flight 2 times | A night-flight lounge (`music-skyline`) |
| **Kilig Scanner** | `scanner` | A love lab at night. The screen powers on like an old monitor; the guest ticks their symptoms and holds a thumb on the scanner while a heart monitor races. The readings climb (butterflies counted, the kilig gauge past the red), and the lab searches its records for the cause: a redacted name decodes into the sender's, with their photo inside an X-ray heart. The prescription is the creator's own words, signed Dr. Paolo. Every second opinion agrees. | Bea took a double dose 💊💊 · symptoms: phone smiles, butterflies, up late · asked for a second opinion · let go of the scanner 2 times | Love-lab synths (`music-lab`) |
| **Basahan Kita** | `tarot` | A fortune teller's tent. Velvet curtains part on a crystal ball that asks to read the guest's love life (a skeptic is read anyway). The deck fans out and the guest picks three cards: the past, the present and the future, which has the sender's face. Reshuffle all you like: the same three come back, a little more insistent each time. Accept, and they melt into a 22nd card that is in no other deck: the two of them. | Bea accepted their destiny ✨ · said they don’t believe in this (and got read anyway) · reshuffled 2 times, and the same three cards came back | Fortune-tent strings (`music-mystic`) |
| **Asaran Arena** | `arena` | The owner's own arcade punch battle from `reference/`, redrawn and with new sounds. The guest (red corner, "You") and the sender (blue corner) trade playful punches for three rounds: Jab, Dodge their wind-ups, Special once the combo reaches x3, and Asar (a tease) to fluster them. Arcade scoring with combos and criticals, confetti after every round, a fight log, a rematch if they want one, then a truce. | Bea beat you in Asaran Arena 🏆 12,840 to 9,310 · best combo x6 · 4 criticals · dodged you 5 times · teased you 3 times 😜 | Arcade sports funk (`music-showdown`) |
| **Mehppy Birthday** | `goats` | A barn, string lights and a choir of five goats in party hats, booked to sing Happy Birthday to the guest. The guest conducts: each tap is the next note, bleated by the goat whose pitch it is, as fast or as slow as they tap. Then a cake, a wish (held down), three candles (tapped), and the baby goat eats the cake. | Bea conducted the goat choir 🐐🎶 at 96 BPM · made a wish ✨ · blew out 3 candles (then a goat ate the cake) | The goat choir (`music-goats`) |
| **Meme Tayo** | `meme` | A meme dump about the two of them, "posted" by the sender: five memes made on the spot from their own photos (an image macro, a "nobody:" post, expectation vs reality, a tier list, a partner rating). Each has a twist to tap; then the guest reacts (😂 💀 😍) and the laugh meter fills. | Bea reacted to your memes: 😂 3 · 💀 1 · 😍 1 · rated you 5★ right away · ranked themselves S tier (overruled 👑) | A goofy pizzicato bop (`music-meme`) |
| **Countdown Champ** | `champ` | New Year's Eve on a city rooftop. Champ, a boxing coach (an original cartoon tarsier with the new year on his headband), trains the guest for the last fight of the year: ten punches on the heavy bag, counting down, until the old year is knocked off the roof. Then every tap on the sky launches a firework, and the finale is a fight poster with the two of them in the same corner. From July on, the years are the coming New Year's. | Bea knocked out the old year in 9s 🥊 · launched 7 fireworks for 2027 🎆 | Auld Lang Syne as a stadium march (`music-countdown`) |

If a play-through stops early, the row says only what is known so far, such as "Bea said yes to a date 🎬".

---

## 3. Pictures, clips, music: where they come from

The dashboard's Library shows the same credit on each item.

**Photos.** Every Fun design starts with one couple, a photo series by Samson Katt on Pexels. The Pexels License allows use and changes without credit; we keep the credit anyway.

| Library item | Source |
|---|---|
| `photo-her-1`: Her, laughing on the street | pexels.com/photo/5225494 |
| `photo-her-2`: Her, on a summer walk | pexels.com/photo/5225493 |
| `photo-her-3`: Her, looking back | pexels.com/photo/5225491 |
| `photo-him-1`: Him, leaning on a rail | pexels.com/photo/5225509 |
| `photo-him-2`: Him, by the bikes | pexels.com/photo/5225499 |
| `photo-him-3`: Him, on a quiet street | pexels.com/photo/5225500 |

**Clips.** Eight seconds each, 720 × 1280, from Pexels under the same license.

| Library item | Source |
|---|---|
| `clip-rose-hands`: A red rose in her hands | pexels.com/video/10536904 |
| `clip-sunset-hands`: Hands at sunset | pexels.com/video/28870907 |
| `clip-hilltop-walk`: A walk on the hill | pexels.com/video/28870908 |
| `clip-night-drive`: City lights at night | pexels.com/video/31845195 |
| `clip-hand-in-hand`: Hand in hand | pexels.com/video/3327617 |
| `clip-beach-sunset`: The beach at sunset | pexels.com/video/9241579 |
| `clip-pillow-fight`: A pillow fight | pexels.com/video/6657832 |

The files are in `public/assets/art/library/`. They were fetched and cut by `studio3d/fun-stock.php`, which stays on this PC.

**Music.** One piece per design, composed and synthesized offline by `bin/compose-audio.php`, with no samples. Lorcove owns every recording. Twelve are original melodies. Two arrange public-domain songs: Happy Birthday to You (Mildred and Patty Hill, 1893) for the goat choir, whose voices are `bleat()`, and Auld Lang Syne (traditional) for Countdown Champ.

**No meme recordings and no real people.** The owner asked for a birthday meme with a well-known novelty song and a New Year meme with a famous boxer. Neither recording, voice nor likeness is used: the birthday became an original goat choir and the New Year an original cartoon champ. The files are `public/assets/audio/<id>.m4a`, each with a `.json` that holds its length.

**Sound effects** are made in the browser while the game plays. There are no files.

**Gallery cards and link pictures** are drawn by Lorcove's own code:
- `studio3d/fun-cards.php` draws each design's gallery cards, poster and nameless `social-og.jpg` from its live cover.
- The editor draws a page's own link picture (`public/assets/js/play/picture.js`). The server accepts only a 1200 × 630 JPEG.

**Fonts** are in `public/assets/fonts/`. Their license is in `OFL.txt` there.

---

## 4. How a Fun game is put together (for a developer)

A game is one module, `export async function play(ctx, stage, fx, { finale, alive })`, that runs on a stage. A new game touches these files:

| File | What goes there |
|---|---|
| `app/templates/<design>.json` | The design: occasion `fun`, kind `play`, its game, fields, `freePhotos: each`, art folder and the extra pictures the game needs |
| `public/assets/js/play/<game>.js` | The scenes. Shared helpers: `kit.js` (motion, words, sounds, photos, stories) and `moves.js` (cuts, wipes, counting, press-and-hold, `clearPanel`) |
| `public/assets/css/play/<game>.css` | Its look, sized in `cqw`/`cqh` of `.pl-root` |
| `app/views/guest/covers/<game>.php` | The closed cover (`data-bind="from"`, `data-photo="from:0"`) |
| `public/assets/js/play/mount.js` | `GAMES`: how the game is loaded. `EXITS`: how its cover leaves when tapped, a move of its own (transform, opacity or clip-path only). The suite fails a game without one |
| `public/assets/js/play/picture.js` | `DRAW.<game>` and `FONTS.<game>`: the link picture. It must also work with no photo |
| `app/src/Domain/Play.php` | `ANSWERS.<game>` (what the page may send: bool, int, text or side), its line in `summary()`, `COVER_FONTS` |
| `app/src/Domain/Seeder.php` | Its place in the gallery (`$order`) and its music |
| `bin/compose-audio.php` | Its music |
| `public/assets/js/editor.js` | `GROUP_LABEL`, if the design has a field group of its own |

Then run `php bin/migrate.php --seed` and `php -d extension=gd studio3d/fun-cards.php <design>`. The first time, the seed refuses a design without its art and `fun-cards.php` needs the seeded design. So copy another design's five art files into the new folder, seed, then run `fun-cards.php`, which replaces them. Check the gallery afterwards: a copy left in place shows the other design's card.

**Rules learned the hard way:**
- **The Create card.** On a published Free link, the end card covers the lower ~47% of a phone. After `finale()`, measure it and move the last words above it (`moves.js` `clearPanel`, the lift in `claw.js`, the scale in `quiz.js`). Previews and Premium pages show a short panel only, so check on a published Free link.
- **The music button** sits 14 px from the top right and is 40 px wide. Keep the top-right 64 px of every scene clear.
- **Fill mode.** `kit.js` animations hold their last frame (fill `both`). When a CSS state (dimmed, pressed, locked) must win afterwards, use fill `backwards`.
- **Font weights.** Lorcove Round exists only in weight 800, Lorcove Punch only in 900, Lorcove Wide only in 300.
- **Reserved class names.** `.pt` and `.halo` already mean particles and the button halo in `play.css`.
- **Curly quotes in PHP.** In PHP strings, never write a variable straight before a curly quote or another non-ASCII character. PHP reads `"“$how”"` as a variable named `$how”`, and that broke Sorry Na's line once. Write `{$how}`. A test now runs every game's line.
- **Reduced motion.** With Simple view or reduced motion (`calm()`), nothing moves by itself.
- **The button that runs away.** `runaway()` moves the button out of its row into the scene. If the scene's column has a `z-index`, give the moved button a higher one, or it hides behind the column after the first dodge (`.fw-open > .fw-no`).
- **"Shown" in a walk.** A row often fades in while its buttons keep opacity 1. A walk must wait until the button and every box around it are visible, or it taps before the game listens (`$vis` in `fun-flight.php`).
- **Listen before you show.** Call `tap(button)` (or add the listener) before the button is added or faded in. A quick guest, or a walk, taps the moment it shows.
- **`hop()` lands at `from` + (dx, dy).** To jump in from off-screen and land at home: `hop(el, off, 0, { from: [-off, 0] })`. Countdown Champ once stayed off-screen because of `hop(el, 0, 0, { from: [-off, 0] })`.
- **Class names from the site.** `site.css` styles some plain class names everywhere (`.top` is one). Prefix every class with the game's own letters (`.mm-up`, not `.top`).
- **A held animation wins.** A `kit.js` animation (fill `both`) keeps its last transform, so a CSS animation of the same property on the same element stops. Put the CSS pulse on a child, such as a `<span>`.
- **Clipped or buried.** A box with `overflow: hidden`, or with a stacking context of its own, clips or covers what flies out of it. Move the flying piece into `fx`, or fly a copy and hide the original.
- **Hidden by CSS.** When CSS gives an element `opacity: 0`, `style.opacity = ''` does not show it. Animate it in, or set the opacity.

---

## 5. How to check a Fun design

| What | Command |
|---|---|
| Service rules | `php -d extension=gd tests/run.php`. Five groups start with "fun:": every design is a whole game (cover and how it leaves, fonts, module, look, answers, link picture, art); the link names the sender and a private one names nobody; answers reach the creator (every game's line is printed with all its answers and with one); the link picture is the page's own 1200 × 630 JPEG; Free holds three photos of each person |
| Love Claw in a browser | `php tests/e2e/fun-claw.php [link] [screenshot folder]` |
| The Know-Me Show in a browser | `php tests/e2e/fun-quiz.php [link] [screenshot folder]` |
| Fly With Me in a browser | `php tests/e2e/fun-flight.php [link] [screenshot folder] [width] [height]` |
| Treat Ko!, Sorry Na?, Kilig Scanner, Basahan Kita, Asaran Arena, Mehppy Birthday, Meme Tayo, Countdown Champ in a browser | `php tests/e2e/fun-<game>.php [link] [screenshot folder] [width] [height]`, with the game's name: `treat`, `sorry`, `scanner`, `tarot`, `arena`, `goats`, `meme`, `champ`. `sorry` and `tarot` take `free` after the height, `scanner` takes `free` or `denial` |
| Every cover's exit | `php tests/e2e/fun-exits.php [site address] [screenshot folder]`: taps each Fun design's cover and catches it twice on its way out |
| Gallery cards and the nameless link picture | `php -d extension=gd studio3d/fun-cards.php [design …]` |

Without a link, each walk plays the design's preview. It keeps a screenshot of every step and exits with code 1 on a failure or a console error.

**Only one headless Chrome at a time on this PC.** The walks and `fun-cards.php` wait for `storage/browser.lock` to be free, hold it while they run, and remove it at the end. Never pipe a Chrome run into `head -1`: that leaves Chrome running.

---

## 6. Tested

Labels as in [HANDOFF.md](HANDOFF.md). **Local** means verified on this PC, in headless Chrome or by the service suite.

| Design | What was run (10 and 11 December 2026) | Result | Label |
|---|---|---|---|
| Love Claw | `fun-claw.php` on the preview and on a published Free link, phone size. Three tokens: a capsule that slips, the plush heart, then a capsule. Every prize opened, a coupon picked for first, the end. Checked that the last words stay above the Create card. The creator's row: "Bea Santos won you in the claw machine 🧸 + Unlimited kisses · wants to use "Unlimited kisses" first 😘". | Passed, no console errors | Local |
| The Know-Me Show | `fun-quiz.php` on the preview and on a published Free link. The round: Q1 right; Q2 "cut two", then right; Q3 "crowd vote", then wrong; Q4 right; Q5 the clock runs out. Final score 3/5 with about 500 points; the points vary with the time bonus. Checked that the certificate stays above the full Create card (form and sponsor line). The creator's row, counted by the server: "Bea knows you 3/5 📺 · 497 points · missed your comfort food, who fell first". The editor: the answers group with its hint, and the link picture "Paolo sent a magic ✨". | Passed, no console errors | Local |
| Fly With Me | `fun-flight.php` on the preview and on a published Free link, at 390 × 844 and 360 × 640. "Miss the flight" dodged twice, then check-in; the day and time flipped; the board flipped twice to Samgyup; two taken seats and the sender's seat tapped before the window seat; a pick-up place typed in and a note; the shade opened, take-off, the in-flight movie skipped, the stamp. Nothing sticks out of the screen at any step, and the passport ends above the full Create card on both sizes. The creator's row: "Bea booked a flight with you ✈️ · Sat, Dec 12 at 8:45 PM · Samgyup · The café by the park · "Window seat, I want the view 😘" · tried to miss the flight 2 times". The editor: the link picture "Paolo sent a magic ✨", with his photo in a plane window. | Passed, no console errors | Local |
| All fourteen | `tests/run.php`: 51 groups, including every game's line and its cover exit. The whole suite on 11 December; the five Fun groups again after the exit check was added | 51/51, then 5/5 | Local |
| Flowers for You, Date Night, Kilig Knockout, Treat Ko!, Sorry Na? | Each was played in the browser by the session that built it. Those runs are not recorded here. | — | — |
