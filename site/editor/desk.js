/* the site starts here with the drafts in it, and the tools of the editor around it */
import './shelfdata.js';
import '../engine/start.js';
import './linkwindow.js';
import './chapterdesk.js';
import { PICS } from '../engine/home.js';
import { guest } from '../engine/guest.js';
import { chapter } from '../engine/state.js';
import { bodyClass } from '../engine/core.js';
import { addPlus, showAgain } from './covers.js';
import { startBar } from './bar.js';
import { newArticle } from './details.js';
import { startDrafts } from './drafts.js';

bodyClass.add('editing');
/* Save and Publish are always at hand */
guest.stays = () => !bodyClass.contains('preview');
startBar();
startDrafts();
if (chapter) guest.chapter(chapter);
addPlus().then(showAgain);
/* the plus comes to the front like every cover, and there it asks for the title */
guest.press = d => d.plus && (newArticle(PICS.find(p => p.d === d).a), true);
