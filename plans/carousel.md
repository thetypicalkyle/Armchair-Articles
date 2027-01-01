# Article carousel, marks and versions (test site only)

Status, 2027-01-01: a prototype for choosing stands on the test site, source in `site/`. It is a copy of the finished main site (version 20261231233318) with the wheels put in. After the choice the final build goes on the simplified code of the main site. The main site doesn't change.

## Where it goes
- Public test repository `thetypicalkyle/Armchair-Articles-Test` (public since 2027-01-01). Address: https://thetypicalkyle.github.io/Armchair-Articles-Test/ The cloud can push there, but can't change its settings.
- The branch `main` holds the finished build, that is what the address shows. The source, the plans, the drawings and the test articles lie in the same repository on the branch `claude/project-thread-2h9uoy`. Not copied here: rules, logs and saved source texts of the private project.
- `scripts/publish.mjs` needs a test target: no "Published" mark, no change of the backup.

## Wheel
Three wheels in the real site, with a switch in the corner that is only for the test. The address takes `?wheel=records`, `toward` or `away`. What the user asked for on 2027-01-01:
- All effects of the main site stay: hover, tilt, press, the growing of the cover into the article, pull up to search.
- Records (liked most): covers stand with their edge to the reader, the front one turns its face. No colored edges. Large. Always the same number on both sides, now five, up to the edges of the screen.
- Toward you: a perfectly even arc, the covers themselves are bent, the ends are soft.
- Away from you: an even arc almost to the edges of the screen. On a computer long, with more room between the covers. Not even squares: each farther cover is turned more in perspective.
- Blur: must not catch the eye. It follows the depth, like a lens: a little at rest, more while the wheel turns, sharp again when it stops. The front cover is always sharp.
- The title and the line under it are typed anew, letter by letter, quietly.

One law for all three (user's second answer, 2027-01-01 02:20):
- The front cover is flat, straight and the largest, as on the main site. Only it comes forward under the mouse.
- A side cover keeps its place, form and picture. Under the mouse it gets the outline, grows a little and turns a little. A press brings it to the front. Everything that is seen can be pressed.
- The title always names the front article. It is typed anew only when another article comes to the front, once also on a longer way. The line with the date changes softly.
- Records get a little smaller to the sides. Light blur on all three.
- Until the user has chosen: only a Windows computer in Chrome. All other devices after that.

How it is made: `site/engine/wheel.js` holds the places of the covers, `home.js` turns them with one number. All covers are drawn by the graphics chip (WebGL 2) as strips that can bend, with the same matrix as their links on the page, so there is never a change from one picture to another. Without the chip the page shows the covers itself, flat.

Turning: drag, swipe, two fingers on a trackpad, a notch of a mouse wheel, arrow keys. A light swipe goes one article, a strong one several, at most four. It always stops exactly on one. A press on a side cover brings it to the front, a press on the front one opens the article. The wheel has no end.

## First screen
Title comes from above, caption from below, the drum turns in and stops at the right article. All together, about a second, once per visit. It can be interrupted by a touch. Not on the way back from an article. With reduced motion only a fade.

Which article stops in front: the one being read, otherwise the newest unread one, otherwise the newest.

## Marks
A square tab in the look of the number on the pictures of the chapter list, half out of the lower edge of its cover. On every cover that has something to say and room for it. It belongs to its cover and goes wherever that goes. Black for New and Reading, the color of the page for Finished. When the mouse has rested on a cover for a third of a second, the tab says more: the name of a side article, or where the reading goes on. One at a time:
- New: 30 days after the article came out, until it is opened.
- Reading: opened, place remembered. A thin line in the tab shows how far. Goes away with the place after 7 days. A press goes on from the place, under the mouse the tab says "Continue from Chapter 5".
- Finished: the end was reached. Kept for good. Not "Read": that word is also an order to read.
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
