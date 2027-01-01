# Armchair Articles, test

The test version of the site. It is a full copy of the main site with a wheel of 12 articles on the home page. Everything for the test lies here and nowhere else.

| Where | What |
|---|---|
| branch `main` | The finished build, shown at https://thetypicalkyle.github.io/Armchair-Articles-Test/ |
| this branch | What it is made from |
| `site` | The source of the site: `engine` the code, `style` the look, `articles` the texts, `media` the pictures |
| `scripts` | Preview (`node scripts/server.mjs`), build, pictures, and `show.mjs`, which puts the build on `main` |
| `tests` | `check.mjs` checks the site in a browser, `lint.mjs` the code, `editor.mjs` the way through the editor |
| `articles` | 11 test articles in the longer form that waits for the editor. `convert.mjs` writes them into `site/articles`. `seed.js` gives some of them a label on the first visit |
| `site/editor` | The editor at /edit. What it does and how: `plans/editor.md` |
| `plans` | What was decided and why: the wheel, the editor, what is next |
| `archive` | The wheel "Records", put aside. It stays |
| `drawings` | First pictures |

# The wheel, file by file

| File in `site/engine` | What it does |
|---|---|
| `wheel.js` | The law: where a cover stands, how it turns and bends. Only numbers |
| `home.js` | What moves now and where every cover is in this frame |
| `turning.js` | The mouse, a finger, a trackpad and keys turn it |
| `painter.js`, `shaders.js` | Draw the covers and the labels on the graphics chip |
| `covers.js` | Loads the pictures of the covers: the front one first, large ones only for those that stand near |
| `labels.js` | New, In progress, Finished. What is read is kept in `place.js` |
| `caption.js`, `retype.js` | The title that types itself anew |
| `opening.js` | The first moment of the home page |
