# Article carousel, marks and versions (test site only)

Status, 2027-01-01: a prototype for choosing stands on the test site, source in `site/`. It is a copy of the finished main site (version 20261231233318) with the wheels put in. After the choice the final build goes on the simplified code of the main site. The main site doesn't change.

## Where it goes
- Public test repository `thetypicalkyle/Armchair-Articles-Test` (public since 2027-01-01). Address: https://thetypicalkyle.github.io/Armchair-Articles-Test/ The cloud can push there, but can't change its settings.
- The branch `main` holds the finished build, that is what the address shows. The source, the plans, the drawings and the test articles lie in the same repository on the branch `claude/project-thread-2h9uoy`. Not copied here: rules, logs and saved source texts of the private project.
- `scripts/publish.mjs` needs a test target: no "Published" mark, no change of the backup.

## Wheel
Two wheels and a fan in the real site, with a switch in the corner that is only for the test. The address takes `?wheel=records`, `toward` or `fan`. What the user asked for on 2027-01-01:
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
- The title and the line under it always have one place, one size, one weight and one spacing, for every article. Every letter stands in a box of its own as wide as in the plain text. On a change the old letters run through a few others, turn into the new ones and move to their places (`retype` in `wheel.js`). No wipe, no fade.

The fan, sixth try (from the user's drawing, 04:21): an arc from the upper left corner through the middle down to the bottom, before the search button. To both ends the covers get smaller in even steps until they are really small. Each has its own title. The logo lies over the covers.
- The arc is cut into places, a cover is as large as its place. So covers never lie over each other, at rest, in a turn or under the mouse, and nothing changes its order.
- The mouse works by one law for all covers, the front one too, as in the chapter list and the Dock: three numbers run softly after the mouse (the place on the arc, the strength, how high on the cover), and size, place, light, outline and tilt of every cover follow from them. What is under the mouse stays under it. At most the front one grows from 0.85 to 1.
- Whether the mouse is on a cover is measured on the cover itself. Measured along the arc, the corners of leaning covers did not answer.
- Turned down earlier: right to left, small squares, the arc with search on the left, an S line with a large front cover and small neighbors, a front cover with its own physics.

Going into an article and back (04:21). `leaveHome` in `home.js`: one number, `flow.away`, 0 = at home, 1 = gone, on a spring, so it can turn around at any moment.
- Fan: the covers run up along the arc like a snake, the upper ones first. Back they come from the top and slow down in their places. Loading the page looks the same, a little slower.
- Toward you: each cover goes up with a speed of its own, a new one every time. Loading the page turns the ring in.
- The strip behind the flying logo is clear while covers are behind it.
- For later: `pull.js` (pulling the search on a phone) uses the same strip and doesn't make it clear yet. Look at it when phones come.
Records (practically ideal) is put aside in `archive/`, too many covers at once for now.
All choices use one painter and one engine, a wheel is only a law of places in `WHEELS`.
- Until the user has chosen: only a Windows computer in Chrome. All other devices after that.

How it is made: `site/engine/wheel.js` holds the places of the covers, `home.js` turns them with one number. All covers are drawn by the graphics chip (WebGL 2) as strips that can bend, with the same matrix as their links on the page, so there is never a change from one picture to another. Without the chip the page shows the covers itself, flat.

Turning: drag, swipe, two fingers on a trackpad, a notch of a mouse wheel, arrow keys. A light swipe goes one article, a strong one several, at most four. It always stops exactly on one. A press on a side cover brings it to the front, a press on the front one opens the article. The wheel has no end.

## First screen
Title comes from above, caption from below, the drum turns in and stops at the right article. All together, about a second, once per visit. It can be interrupted by a touch. Not on the way back from an article. With reduced motion only a fade.

Which article stops in front: the one being read, otherwise the newest unread one, otherwise the newest.

## Marks
A square label, half over the lower edge of its cover. It is a part of the cover: drawn with the same matrix, so it tilts, bends, darkens, blurs and hides with it. It lies exactly on the cover, only on the tilting front one a little nearer. No outline, no opening, no article name, no progress line. On side covers of the wheels it lies nearer to the outer edge, where the cover is seen. It has a plate that is seen on the page and on dark pictures, because on 03:20 the letters without a visible plate seemed to float.
- New: 30 days after the article came out, until it is opened. Bright plate.
- In progress: the quiet plate of Finished with bright letters. Under the mouse the words change to the time left, "57 min left", "1 h 20 min left", one form for every article (04:21): the old words go, the new ones come, the plate takes their width. The line under the title stays as on all articles, "14 chapters" (03:56). Goes away with the place after 7 days. A press goes on from the place. Turned down: a bar along the cover, "5 of 14", "45%", "Chapter 1 of 14", "Chapter 5", "Continue from chapter 5".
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
