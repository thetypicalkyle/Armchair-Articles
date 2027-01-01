# Fifth round (user, 2027-01-01 04:21). Built, waits for the user's answer

Next: the user looks and chooses or asks for changes. Only after the choice, and the user's word, the chosen wheel is joined with a copy of the present main site on the test site, then speed and all devices.

Still only the prototype, a Windows computer in Chrome, test site only. Nothing is moved to the code of the main site yet.

## 1. Progress label
Liked: the look and the change of words. Disliked: "45%" for one chapter and "2 of 5" for several, "1 of 14" is not clear at once. It must be one form for every article.
Choice: the time that is left, "12 min left" (an hour and more: "1 h 20 min left"), counted from the text after the reading place. It says the same thing for one chapter and for fourteen.

## 2. Records
Perfect as it is, but too common and too full: 11 covers look at the reader, and 11 articles don't exist yet. Taken out of the code and the switch, kept in `archive/`. Never delete the archive.

## 3. Toward you
Liked, but the space feels strange. Make the ring larger: only three covers on each side. The first one (beside the main cover) and the third one (at the edge of the screen) are each seen by 65 to 70%, not 50. The second one is whole.

## 4. Fan, made anew. Perhaps two versions to compare
- Arc, not a nearly flat line. The user's drawing, in parts of the screen from the upper left: (0.05, 0) (0.25, 0.13) (0.43, 0.26) (0.60, 0.43) (0.73, 0.58) (0.83, 0.81) (0.88, 1). It gets steeper to the right and leaves at the bottom before the search button.
- Sizes: now the main one is large, its neighbors suddenly small and the rest get smaller only a little, so it doesn't look like something that turns. Wanted: even steps down to really small at the ends, as if the ends are sucked into a black hole, like the chapter list. The main cover may be a little smaller.
- Motion: the same logic everywhere, no change of behavior when the mouse comes to the main cover, also with a fast mouse. Now the main cover and the others have different speeds. The main one may differ a little from the main site, but must not fly around.
- Model: the chapter list (`fanPoses` in the chapter code), like the Dock: a small growth (there 0.42 at most), the neighbors less, the total length stays the same, one smooth value for the pointer and one for the strength. Nothing blinks or jumps, the reader knows what to expect.
- The style of turning should fit too: steps, pleasant to turn, as in the chapter list.

## 5. Going into an article and back
- Fan: the covers leave as a snake along the arc, from the bottom to the top, while the page moves as now. On the way back the snake comes from the top down and slows exactly at its place.
- Toward you: each cover goes up at its own random speed, some faster, some slower, like parallax. Back in the same way.
- Loading the page: Toward you turns in as now. The fan comes as the snake from the top.
- In front stands the article that is being read. On a first visit or after a long break the newest or a random one.
