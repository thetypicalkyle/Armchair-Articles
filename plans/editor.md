# Editor and inserts (test site only)

Status, 2027-01-02: third round, built and on the test site, made and tried only for a computer (the author's wish). Phones and tablets later, on the author's word.

What is where: `site/editor` is a program of its own around the same engine, readers load nothing of it. `edit/index.html` is its page, `404.html` leads any address ending in /edit there. The limits of the fields are in one place, `limits.js`, and wait for the decisions of the main site. The engine has small doors for it: `guest.js` (empty for readers), `rebuild` in `state.js`, `addFlap` in `home.js`.

Login: only the mixed form of the name and password is in the code. It keeps guests out of the page, no more. What protects the site is the GitHub key, which opens only this repository and lies only in the author's browser. Never put it into a file.

Publishing is one commit on `main` that begins with "Editor: ". `scripts/take.mjs` brings these articles into the source before every `show.mjs`, commit them then. Drafts lie in the browser, and with a key also on the branch `drafts`, which everybody can read.


Second round (1 January 2027, asked for by the author: like Notion and Obsidian, no code at every publishing, Save and Cancel, private articles):

- Everything is kept as it is written. Save (Ctrl S) marks a place to come back to, Cancel goes back to it, and Undo brings the rest again. History shows every saved, published and now and then kept moment of an article, up to 80, and brings back any of them. They lie in the browser (`moments.js`, `savedesk.js`), not on GitHub.
- Who can see it (`places.js`, `seen.js`): everyone, only with the link (a page at an address nobody can guess, in no list), private (no page, only the editor shows it). In `edit/site.json` the last two stand in `aside`. Their files still lie in the public repository. The author knows and accepts this until the site moves to real hosting, where private has to be really private.
- GitHub is connected once in a browser and the key has no end date. Without a server this one step can't go away. With real hosting the login alone will do, and then only `github.js` has to be replaced.
- Writing: `# `, `- `, `1. `, `> ` at the start of a line, `*slanted*`, `/` on an empty line opens all inserts and finds them by letters (`typing.js`). The three dots pull a block to another place (`dragging.js`).
- The header stays while writing, so Save is always at hand. In the preview it behaves as for a reader.

Third round (2 January 2027). The author turned down the look of the second one: gray panels, forms, rows of words at the top, things that came and went abruptly, presses that did nothing. The rule since then: the editor has no look of its own, every part of it is one the site has already.

- Small things on the page (inserts, a block, a chapter, chosen words, short news) = the black plate of the hint over a link (`menus.js`). It grows out of what was pressed.
- Windows = the white sheet on the dark page that opens from a link (`window.js`). It flies out of what was pressed and back. There is no Cancel in it: closing is enough, what was changed counts. Only a window that makes something has a button.
- The menu of the article = the list of chapters, out of the upper corner (`fanmenu.js`). Icons are Carbon, as on the site (`icons.js`).
- The cover, the title, the date and the language are changed on the cover itself (`details.js`).
- Save and Cancel are seen only when there is something to save. One word at the top says where the article is and opens one window for publishing and for who can see it.
- No dead presses: what can't be done is not shown, a press beside or under the text puts the cursor at the nearest place, and a press on a word that is still moving counts.

Not tried, the cloud can't: a real key, the players of YouTube and Vimeo, making a video smaller (its Chromium has no H.264), phones.

The plan as it was before:
 Pictures: `drawings/inserts.png`, `drawings/editor.png`.

## Address
https://thetypicalkyle.github.io/Armchair-Articles-Test/edit, later https://armchairarticles.github.io/edit. The test address keeps the name of the repository in it, GitHub gives the short one only to a repository named after the account.

## Inserts
One set of blocks, the same in a chapter and in the window of a link. Every block has one look, so an article never looks patched together.

| Block | From | Look |
|---|---|---|
| Text, subheading, italic, link | typed | as now |
| Quote with its author, list | typed | new |
| Photo, several photos, before and after | file, pasted picture | as now |
| Video | file | as now, never starts by itself |
| Video | YouTube, Vimeo | plays here |
| Sound | file | new, one line |
| Card: book, film, page | link, title, author, cover | new. Upright cover for a book, wide for a page. A film can be as wide as a video |
| Table, bars | typed | as now. A table too wide for a phone scrolls sideways inside |
| Experiment | only by code | as now |

- Netflix and other paid services don't play inside another site. They get the film card: a picture in the place and shape of a video, title, author, "Watch on Netflix", opens in a new tab. No play button, because nothing plays here.
- A page can't read another page by itself, browsers forbid it. So a pasted link fills in what is known (YouTube, Vimeo: title and picture), for others the title and the cover are put in by hand.
- A photo by link is copied to the site, not loaded from the other site: it could disappear, and readers would be seen by that site. The editor asks for the file if the other site doesn't allow the copy.

## Own photos and videos
- Photos: made smaller in the browser before sending, up to 1700 pixels, with the light copies. Safari may not write WebP, then JPEG.
- Videos: made smaller in the browser too (WebCodecs through Mediabunny), to MP4 with H.264, because films from an iPhone don't play everywhere. Limit 24 MB, about a minute at good quality. Longer ones go to YouTube, unlisted, and are put in as a link.
- Room: GitHub allows 1 GB for a site and about 100 GB of traffic a month. The main site has about 92 MB now. The editor shows how much is used.

## Writing
- /edit is the same home page and the same article, plus editing. The last cover on the drum is a plus: date, language, title, cover, all may stay empty.
- Text is typed straight on the page. Chapter number, large first letter, sizes and line breaks come by themselves, with the same code as for the reader.
- An empty line has a plus on its left, on a phone in the row over the keyboard. Selected text shows Link, Italic, Subheading, Quote. A new link opens its window at once and the note is written in it.
- A click on a photo or a card: caption, source, change, remove. Blocks are moved by dragging.
- The chapter list has a plus. Chapters are dragged, renamed and removed, the numbers follow. The picture in the list is the first photo of the chapter.
- Undo for everything. Every change is saved at once.
- Preview shows the page as a reader sees it. Publish puts it on the site, it takes a minute or two.
- New version: from the last one or from zero. Then choose which one readers get. The list of changes stands behind the version line, written by the author.
- Typing itself is done with ProseMirror (free, MIT), loaded only on /edit. Writing this part ourselves breaks on phone keyboards and other languages.

## Sign in
The site has no server, so a password checked by the page would protect nothing: anyone can read the page. The real lock is GitHub. /edit asks for a key that the author makes once on GitHub for this one repository. The browser's or the iPhone's own password manager keeps it and fills it in, so it feels like a login. Without the key nothing can be saved or published. The key is never written into the site, and the page keeps it only while it is open. /edit gets the strictest list of allowed addresses.

## Drafts
The user's decision, 2027-01-01: no new repositories, everything stays in the test repository, drafts too. They are saved on the device at once and then in the test repository on a branch of their own, `drafts`, so they never show on the site and can be continued on another device. The repository is public, so somebody who looks into it can read them (the user knows). Where drafts lie for the main site is decided when the editor moves there.

## Code
- An article becomes a data file, one per article and version. Publishing adds this file, its photos and one line in the list of articles, all in one step, so the site is never half new.
- Publishing also writes the article's own page with its title and cover for links in chats (see `carousel.md`).
- Nothing of the editor is loaded by a reader: its code, styles and ProseMirror are separate files that only /edit asks for. It uses the same blocks and motions as the site.
- `scripts/publish.mjs` must keep what was published from /edit.
- Check: everything written by hand goes through one place that allows only known blocks, so nothing pasted can run as code.

## Test
The 11 test articles hold every block. "Everything Is Connected" has 18 windows, one for each kind of content. "Ten Films from the Moon" has the cards and the sound.

## Added on 2027-01-01 evening
- A title takes up to 80 letters. The field counts them and shows how the title stands under its cover on a phone.
- Every chapter can get a picture of its own for the chapter list. Without one: its first photo, and without a photo its first letter.
- A chapter can have any name. An article can't be called like a folder of the site (articles, media, fonts, style, edit).
- A set of photos takes the form of its first photo, the others are cut to it: the editor shows the cut.
