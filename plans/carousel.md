# Article carousel, marks and versions (test site only)

Status, 2027-01-01: design settled, not built. It starts from the finished and simplified version of the main site. The main site doesn't change.

## Where it goes
- Public test repository `thetypicalkyle/Armchair-Articles-Test` (public since 2027-01-01). Address: https://thetypicalkyle.github.io/Armchair-Articles-Test/ once Pages is on. The cloud can push there, but can't change its settings.
- The branch `main` holds the finished build, that is what the address shows. The source, the plans, the drawings and the test articles lie in the same repository on the branch `claude/project-thread-2h9uoy`. Not copied here: rules, logs and saved source texts of the private project.
- `scripts/publish.mjs` needs a test target: no "Published" mark, no change of the backup.

## Wheel
The first drum was turned down on 2027-01-01. The user sent three pictures (pinterest.com/pin/776871004522782422, /450711875208051621, /972707219572135257, the third is a video) and asked for three wheels to compare. They are at `/wheel/` on the test site, source `wheel/` on `main`:
- Records: covers stand edge to the reader like records, the front one turns to face.
- Toward you: a ring seen from inside, the sides come toward the reader and grow.
- Away from you: the front cover is the largest and stands before the others, they are stepped back behind it, a little turned inward, darker, and fade out after two.
Wait for the user's choice. The scrolling layer of the device with snapping works for all three (checked in Chrome and in the engine of Safari).

Old look: `drawings/drum.png`, numbers in `drawings/drum.html`.
- Pictures stand around a drum seen from outside. Angle between neighbors 22 degrees, radius 2.75 picture widths, perspective 1.9 widths. The back is never drawn, so the number of articles doesn't matter.
- The one in front is flat, bright, and has all the present answers to a mouse and a finger. The others are only covers: smaller, turned away, darker to the side. Darker in both themes.
- Drag, swipe, two fingers on a trackpad, arrow keys. A light swipe goes one article, a strong one several, and it always stops exactly on one.
- A press on a side cover brings that one to the front by the shorter way. A press on the front one opens the article, as now.
- First try at the build: a native scrolling layer with snapping, so the throw and the stop are the device's own, as in the chapter list. Measure it against the present spring. Without an end, the drum is a circle.
- Title and line under it change when a new cover reaches the front.
- The pull up to search and the browser's own gestures stay as they are.

## First screen
Title comes from above, caption from below, the drum turns in and stops at the right article. All together, about a second, once per visit. It can be interrupted by a touch. Not on the way back from an article. With reduced motion only a fade.

Which article stops in front: the one being read, otherwise the newest unread one, otherwise the newest.

## Marks
A bubble over the front article (user's wish, 2027-01-01: a word in the gray line was not seen). Shape by the user's picture: a round body, a half circle and a dot below it on the right, like a thought. It grows out of the dot, and when another article comes to the front it narrows or widens to the new word, or goes back into the dot. To try: `/wheel/`. Black for New and Reading, gray for Read. Never on the covers beside it. One at a time:
- New: 30 days after the article came out, until it is opened.
- Reading: opened, place remembered. Goes away with the place after 7 days. A press goes on from the place.
- Read: the end was reached. Kept for good.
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
