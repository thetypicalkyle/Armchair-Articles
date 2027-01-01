# Article carousel, marks and versions (test site only)

Status, 2027-01-01 evening: the wheel Toward you is a part of a full copy of the finished main site (version 20270101165203), on all devices. The files of the wheel are listed in `README.md`. The main site doesn't change.

## Where it goes
- Public test repository `thetypicalkyle/Armchair-Articles-Test` (public since 2027-01-01). Address: https://thetypicalkyle.github.io/Armchair-Articles-Test/ The cloud can push there, but can't change its settings.
- The branch `main` holds the finished build, that is what the address shows. The source, the plans, the drawings and the test articles lie in the same repository on the branch `claude/project-thread-2h9uoy`. Not copied here: rules, logs and saved source texts of the private project.
- `node scripts/show.mjs "what changed"` builds the site and puts it on `main`.

## Wheel
One wheel in the real site, Toward you. What the user asked for on 2027-01-01:
- All effects of the main site stay: hover, tilt, press, the growing of the cover into the article, pull up to search.
- Records (liked most): covers stand with their edge to the reader, the front one turns its face. No colored edges. Large. Always five on both sides, up to the edges of the screen. Since 03:20 on the same arc as "Toward you": they get larger and wider apart to the edges.
- Toward you: the reader stands inside a real circle. Far ahead the ring is small, to the sides it comes closer. The distance seen between two covers is the same everywhere, the upper and lower edges of all covers make one unbroken curve (03:39). A cover lies exactly on that curve and has no dip of its own (03:56). The one under the mouse lies over its neighbors, only not over the front one. Three covers on each side (04:21): the first, beside the front one, and the third, at the edge of the screen, are each seen by about two thirds, the second is whole. The front one has stepped out of the ring and is large.
- Away from you: taken out (03:20), it made the site look empty.
- Blur: each cover is soft or sharp as a whole, with its edges and its label. Under the mouse the whole cover gets sharp. A little at rest toward the ends, more while the wheel turns. The earlier blur lay over the finished picture, so a cover could be half sharp (turned down 03:20).
- The title and the line under it are typed anew, letter by letter.

One law for all three (user's second answer, 2027-01-01 02:20):
- The front cover is flat, straight and the largest, as on the main site. Only it comes forward under the mouse.
- A side cover keeps its place, form and picture. Under the mouse it gets the outline, grows a little and turns a little. A press brings it to the front. Everything that is seen can be pressed.
- The title always names the front article. It is typed anew only when another article comes to the front, once also on a longer way.
- The title and the line under it always have one place, one size, one weight and one spacing, for every article. Every letter stands in a box of its own as wide as in the plain text. On a change the old letters run through a few others, turn into the new ones and move to their places (`retype.js`). No wipe, no fade.

Chosen by the user on 2027-01-01 18:10: Toward you. The fan is turned down for good (six tries, the last one is in the commit before) and deleted, with its switch.

Round seven (18:25), on the real code:
- Opening and coming back take 0.68 seconds, the very first opening 0.86, with a curve that starts softly (`PAGE` in `motion.js`). The covers are seen for about a third of a second both ways. Their places follow from the page's own motion (`partCovers` in `home.js`), there is no second clock.
- No strip between the home page and an article, so nothing cuts the covers. The caption fades on the way. On the way to search the strip stays, because there the page goes under the title.
- In progress: under the mouse the plate itself is the bar, filled up to the part that is read, with "60%" in it. No word "read". The lines of % are drawn thicker.
- Light theme: New is black, the others are white paper with a small shadow. Labels are not darkened there. In the dark theme as before.
- Real labels: New = out for less than 30 days and never opened, In progress = there is a reading place, Finished = read to the end. `articles/seed.js` gives some of them on the first visit, only on the test site.
- A label is a little smaller on a small cover.
- A phone shows the middle of the same ring: the front cover and a piece of its neighbors.
- Loading: every cover has pictures of its own, already cut (`scripts/images.mjs`). The front one comes first, then small ones, large ones only for those that stand near. Large pictures are given to the chip only while nothing moves. An article is made ready as soon as its cover stands in front, before it was only after the click, and that was the freeze.
- A device that can't keep up draws the covers with fewer dots, never fewer than one for a pixel of the page (`painter.feel`).

Going into an article and back (04:21), the first form of it. The rest holds.
- Each cover goes up with a speed of its own, a new one every time, neighbors never nearly the same. The slowest stays a little behind the page, the fastest is almost twice as fast. The page keeps its speed. Away the covers part at once (18:10: before, the page was gone before it was seen), back they settle softly.
- Loading the page turns the ring in.
Records (practically ideal) is put aside in `archive/`, too many covers at once for now.
The wheel is one painter, one engine and one law of places (`wheelOf` in `wheel.js`).

How it is made: see `README.md`. All covers are drawn by the graphics chip (WebGL 2) as strips that can bend, with the same matrix as their links on the page, so there is never a change from one picture to another. Without the chip the page shows the covers itself, flat.

Turning: drag, swipe, two fingers on a trackpad, a notch of a mouse wheel, arrow keys. A light swipe goes one article, a strong one several, at most four. It always stops exactly on one. A press on a side cover brings it to the front, a press on the front one opens the article. The wheel has no end.

## First screen
Title comes from above, caption from below, the drum turns in and stops at the right article. All together, about a second, once per visit. It can be interrupted by a touch. Not on the way back from an article. With reduced motion only a fade.

Which article stops in front: the one being read, otherwise the newest unread one, otherwise the newest.

## Marks
A square label, half over the lower edge of its cover. It is a part of the cover: drawn with the same matrix, so it tilts, bends, darkens, blurs and hides with it. It lies exactly on the cover, only on the tilting front one a little nearer. No outline, no opening, no article name, no progress line. On side covers of the wheels it lies nearer to the outer edge, where the cover is seen. It has a plate that is seen on the page and on dark pictures, because on 03:20 the letters without a visible plate seemed to float.
- New: 30 days after the article came out, until it is opened. Bright plate.
- In progress: the quiet plate of Finished with bright letters. Under the mouse the words change to how much is read, "60%", and the plate fills up to that part (18:25). It is counted by the length of the text before the reading place. The line under the title stays as on all articles, "14 chapters" (03:56). Goes away with the place after 7 days. A press goes on from the place. Turned down: a bar along the cover, time left (everybody reads at another speed, 18:10), "5 of 14", the word "read" after the number (18:25), "Chapter 1 of 14", "Chapter 5", "Continue from chapter 5".
- Finished: the end was reached. Kept for good. Not "Read": that word is also an order to read. Quiet dark plate.
- New version: it was read and a newer version came out.
Limit: Safari deletes what a site stored after 7 days of using Safari without touching the site (webkit.org, 7-day cap). A site without accounts can't keep the Read mark longer there. A site on the home screen is not affected.

## Versions
A small line under the title of the first chapter: "Version 2, 31 December 2026" and a link "Read version 1". In the old one: "Version 1, 27 December 2026" and "Read version 2". Chapter list and arrows stay inside the open version. Home page and search know only the newest. The newest has the plain address `/moon/`, the old one `/moon/v1/`.

## Code
- Loading each article separately, with its own address, title and picture for links sent in chats, is done on the main site first (decided 2027-01-01), together with making the code smaller. The test version is copied from that.
- What the drum, the versions and the editor need from it: articles as plain data, a small separate list of articles, nothing tied to one article, the reading place per article, blocks built in one place, the language per article, pages and search text that can be written without Node, another target for `publish.mjs`.
- The drum and the editor use `motion.js`, `press.js` and the present springs, not a second system. The drum replaces the row in `home.js`, it doesn't stand beside it.

## Test articles
12 in total (user's decision, 2027-01-01): the Moon article with version 2, and 11 that really differ in length, chapters, links, videos, photo shapes and sizes. Only text and media that may be copied. Files: `articles/`.

## After the first try on the PC and the iPhone (2027-01-01 evening)
- The names of chapters in the page begin with `text-` (`pageName` in `core.js`). Chapters called Down and Ink had taken the look of the site's own parts with these names.
- A set of photos has the form of its first photo, the others are cut to it. Never strips.
- A chapter without a picture shows its first letter in the chapter list.
- Halfway between two articles the two covers only touch (`apart` in `wheel.js`). They overlapped and changed places in one frame.
- A slow swipe turns the wheel when it has come a quarter of the way, a quick one always.
- A press on the front place belongs to the article named under it, also while the wheel turns.
- Titles have a fixed room: one line, on an upright phone two. A longer one gets smaller letters until it fits (`fitTitle` in `retype.js`). At most 80 letters, a check watches it.
- An article that was only opened stays New. In progress begins with the first scroll. Without a mouse the label of the front cover turns into the percentage 1.3 seconds after the wheel has stopped.
- Coming home, the article that was read is in front, also after a reload.
- A lost answer of the network is asked for again four times. One lost answer loaded the whole page anew.
- On a phone a chapter shorter than the screen keeps the button of the chapter list.
- YouTube: a video is shown only when its player says that it stands. Before, a slow one began to play by itself.
- The made up reading places of the first days are gone (`articles/seed.js`).
- Wait for the main site: strips of color at the edges of an iPhone when a photo opens. They are fixed there first.

## Second round (2027-01-01, 20:27 in the user's time)
- Which article stands in front when the site opens (`suggested` in `opening.js`): the one that is being read, for 7 days. If there is none, the newest one that was not opened yet and is less than a month old. If nothing is new, a random one that was not opened yet. This changes when the marks can be kept longer.
- The wheel turns in over five covers and not two and a half: half of the way passes while the page is still coming, so the turn was hardly seen.
- Titles of two sizes: the old and the new text are one text that grows or shrinks (`retype.js`). Before, the old letters got the new size in one frame.
- A long swipe through 26 chapters stopped near its end on the iPhone: the finger that began it counted as a press, the chapter under it was laid out unseen and taken away 0.9 seconds later. `neverMind` in `route.js`. Seen in Chrome, not yet on an iPhone. The way of the chapters has only the points it needs (`bendsOf` in `chapters.js`).
- `tests/iphone`: real touches in Apple's simulator (`hand/Hand.swift`), started by a change of `run.txt`. GitHub had no free Mac on this evening.
