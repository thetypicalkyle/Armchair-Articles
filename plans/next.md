# The wheel on the real site code (user, 2027-01-01 18:25)

Toward you is chosen. Order from the user: wait until the last change of the main site is published, copy the whole finished site here, remove the old test code (keep `archive/`), put the wheel in as a real part of it, then the list below. Everything with care from the start: one clean code, no fixes on top of fixes, nothing old broken, all devices.

1. Progress label: a percentage is clear and stays. The stroke of % is too thin, like one pixel. "read" with a small letter looks wrong. Think of something nicer, for example a progress bar that holds the number.
2. Opening an article: the covers' parallax is still not seen, all is over too fast. Coming back is too slow. For the eye both should be about the same. Opening may take a few moments longer.
3. A click on an article freezes the page for a moment and disturbs the motion. Find the cause.
4. At the end of the opening a dark strip at the top cuts the covers. Nothing may be cut anywhere.
5. Light theme: the labels look dirty and don't catch the eye. Work on contrast. In the dark theme they are fine.
6. All motions, the mouse effect too, must fit the rest of the site: curves, softness, look.
7. The page loads too slowly after a reload. Faster, light for weak and strong devices.
8. All devices. Basic checks: bugs, safety, clean code, old functions. Not the global check.
9. Update the test site and show it.

Then, only on the user's word: version 2, more real articles, the editor.

# How
- Parallax: the place of every cover follows from the progress of the page's own motion, each with its own ratio of speed. No second clock, so a busy moment can't tear them apart and turning around works by itself.
- No strip on the way between home and article. The caption fades by itself before it reaches the logo. The strip stays for search.
- Labels: farther covers fade toward the color of the page and not toward black.
