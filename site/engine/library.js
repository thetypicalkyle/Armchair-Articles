/* the articles of the site. Their list comes with every page (entryOf in content.js). The text of an article is a file of its own and comes when it is needed: the article in front on the home page a moment after the page itself, the others when a hand goes to them */
import { searchText } from './content.js';
import { byId, nap, PLACE, ROOT } from './core.js';
export { ARTICLES, articleAt, loadArticle, searchForm, textsOnTheWay, loadTexts };

/* an article with the word seen is not for everyone. Its own page knows of it, but the wheel and the search don't. The editor shows them all */
const everyArticle = JSON.parse(byId('list').textContent),
  ARTICLES = PLACE ? everyArticle : everyArticle.filter(a => !a.seen),
  lineOfId = id => ARTICLES.find(a => a.id === id) || everyArticle.find(a => a.id === id);
/* an older version of an article is an article of its own at the address moon/v1/. It isn't on the wheel and search doesn't know it, so it is made only when somebody asks for it */
const older = {},
  articleAt = id => {
    const now = lineOfId(id);
    if (now) return now;
    const [name, no] = id.split('/v'),
      a = lineOfId(name),
      v = a?.versions?.find(x => x.version === +no);
    return v ? (older[id] ??= { ...a, ...v, id, newest: a, data: null, built: null, texts: null, coming: null }) : null;
  };
/* a phone loses its connection for a moment all the time, so a text is asked for again, like the photos. Before, one lost answer was enough, and the browser opened the page of the article anew: no motion, a jump to the reading place, and the wheel at home stood at its first article again */
const getJson = async u => {
  for (let pause = 300; ; pause *= 2) {
    try {
      const r = await fetch(ROOT + u);
      if (!r.ok) throw Error(r.status + ' ' + u);
      return await r.json();
    } catch (e) {
      if (pause > 2500) throw e;
      await nap(pause);
    }
  }
};
/* data = the article as it is written in its file, coming = it is on its way */
const loadArticle = a =>
  a.data
    ? Promise.resolve()
    : (a.coming ??= getJson(a.file)
        .then(d => (a.data = d))
        .finally(() => (a.coming = null)));
/* the text for search: a.texts = what every chapter says, block by block (searchText in content.js), k = the same in the form in which it is compared. An article that is here has it already, from the others only this smaller file comes. textsOnTheWay = how many are on their way */
const searchForm = s => s.toLowerCase().replace(/ё/g, 'е');
const withSearchForm = L => {
  for (const c of L) for (const f of c.found) f.k = searchForm(f.says);
  return L;
};
let textsOnTheWay = 0;
const loadTexts = (articles, then) => {
  for (const a of articles) {
    if (a.texts) continue;
    if (a.data) a.texts = withSearchForm(searchText(a.data));
    else {
      textsOnTheWay++;
      getJson(a.search)
        .then(L => (a.texts ??= withSearchForm(L)))
        .catch(() => {})
        .finally(() => {
          textsOnTheWay--;
          then();
        });
    }
  }
};
