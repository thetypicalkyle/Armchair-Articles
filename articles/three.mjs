const W = (t, note) => [`Wikipedia: ${t}`, `https://en.wikipedia.org/wiki/${t.replace(/ /g, '_')}`, note];
const long = 'Donaudampfschifffahrtsgesellschaftskapitän';
/* what stands inside a window: note = a list of the same blocks as in a chapter */
const U = 'https://en.wikipedia.org/wiki/', PLANETS = [['Planet', 'Moons', 'Day'], ['Mars', '2', '25 hours'], ['Jupiter', 'more than 90', '10 hours']],
  WIDE = [['Year', 'Ship', 'Crew', 'Start', 'Landing', 'Place', 'Days'], ['1969', 'Eagle', '3', '16 July', '20 July', 'Sea of Tranquility', '8'], ['1971', 'Falcon', '3', '26 July', '30 July', 'Hadley', '12']],
  BOOK = { card: 'book', h: 'Carrying the Fire', by: 'Michael Collins, 1974', url: U + 'Carrying_the_Fire' }, QUOTE = { quote: 'It has a stark beauty all its own.', by: 'Neil Armstrong' },
  WINDOWS = [
    ['Yes.'], Array.from({ length: 14 }, (_, i) => `Paragraph ${i + 1}. The text is longer than the screen, so the window scrolls inside and the page behind it stands still.`),
    ['Three columns.', { table: PLANETS }], ['Seven columns, more than a phone can show.', { table: WIDE }],
    [{ img: 'boot', cap: 'A square photo.' }, 'Text under it.'], [{ img: 'src_lm7', cap: 'Twice as high as wide.' }], [{ img: 'beads', cap: '322 pixels wide.' }],
    [{ img: 'n_crew11', cap: 'One.', side: 1 }, { img: 'n_rice', cap: 'Two.', side: 1 }, { img: 'n_belts', cap: 'Three.', side: 1 }],
    [{ video: 'flagtv', cap: 'A film from the site.' }], [{ yt: 'ONmwIdHCySQ', from: 31, to: 76, cap: 'A film from YouTube.' }], [{ audio: 'step', cap: 'Only sound.' }],
    ['Before the quote.', QUOTE, 'After the quote.'], [{ list: ['one', 'two', 'three, with a line that is long enough to take a second one on a phone'] }], [BOOK],
    [{ card: 'film', wide: true, img: 'n_orion3', h: 'Apollo 10½', by: 'Richard Linklater, 2022', at: 'Netflix', url: 'https://www.netflix.com/title/81161042' }],
    [{ bars: 'Length in meters', rows: [['Rocket', 110, '110'], ['Bus', 12, '12']] }],
    ['Text.', { img: 'marble', cap: 'A photo.' }, QUOTE, { table: PLANETS }, { video: 'flagtv', cap: 'A film.' }, BOOK, { list: ['a', 'b'] }, 'The end.'],
    ['This window has no source and no link “Open”.'],
  ].map((note, i) => ['w' + (i + 1), ['Window ' + (i + 1), i === 17 ? null : U + 'Window', note]]);
export default [
{ slug: 'films', h: 'Ten Films from the Moon', date: '2026-05-19', cover: { img: 'rover', at: 30 },
  src: { tv: W('Apollo TV camera', 'How the pictures were sent from the Moon.'), rover: W('Lunar Roving Vehicle', 'The car was used on the last three Apollo expeditions.'), feather: W('David Scott', 'He dropped a hammer and a feather on the Moon on 2 August 1971.') },
  chapters: [
    { id: 'up', h: 'Up', b: [ { video: 'launch', cap: 'Apollo 11 leaves, 16 July 1969.' }, 'The rocket is 110 meters high and moves slowly at first.', { video: 'liftoff', from: 6, cap: 'Apollo 17 leaves the Moon, 14 December 1972.' }, 'Here there is no fire to see and no smoke.' ] },
    { id: 'down', h: 'Down', b: [ { video: 'approach', cap: 'The landing of Apollo 11, the film and a map.' }, { video: 'step2', cap: 'The first step.' }, 'The pictures [came to Earth live](^tv).', { video: 'flagtv', cap: 'The flag.' } ] },
    { id: 'around', h: 'Around', b: [ { video: 'drive', cap: '[The car](^rover) throws dust, and the dust falls at once.' }, { video: 'hammer2', cap: '[A hammer and a feather](^feather).' }, { video: 'walk', cap: 'Back on the ship.' }, { video: 'artemis', cap: 'Artemis II, April 2026.' } ] },
    { id: 'old', h: 'Old newsreels', b: [ { yt: 'ONmwIdHCySQ', from: 31, to: 76, cap: 'Newsreel, December 1957. The old 4:3 shape.' }, { yt: '9iavKBdPo4U', from: 1010, to: 1110, cap: 'A restored Apollo computer. The wide shape.' }, { yt: 'lIk9sP9pEPM', from: 4, to: 96, cap: 'Newsreel, 1967.' } ] },
    { id: 'elsewhere', h: 'Films that can’t play here', b: [ { card: 'film', wide: true, img: 'n_orion3', h: 'Apollo 10½: A Space Age Childhood', by: 'Richard Linklater, 2022', at: 'Netflix', url: 'https://www.netflix.com/title/81161042' }, { card: 'film', h: 'First Man', by: 'Damien Chazelle, 2018', text: 'A card without a picture.', url: 'https://en.wikipedia.org/wiki/First_Man_(film)' }, { card: 'page', img: 'mcc', h: 'A page with a very long name that goes on and on, because pages on the internet often have such names', by: 'NASA', url: 'https://www.nasa.gov/' }, { audio: 'step', cap: 'Sound alone: the first step.' } ] },
  ] },
{ slug: 'shapes', h: 'Tall, Wide and Tiny', date: '2026-03-05', cover: { img: 'marble', at: 50 }, src: {},
  chapters: [
    { id: 'wide', h: 'Wide', b: [ { img: 'src_tapes14', cap: 'Four times as wide as high.' }, { img: 'src_rep56', cap: 'A cutting from a report.' }, { img: 'wheels', cap: 'Small and wide.' }, { img: 't_pano', cap: 'A panorama.' } ] },
    { id: 'tall', h: 'Tall', b: [ { img: 'src_lm7', cap: 'Twice as high as wide.' }, { img: 'n_rice', cap: 'Upright.' }, { img: 't_fall', cap: 'A waterfall.' }, { img: 'chutes', cap: 'Upright.', side: 1 }, { img: 'n_belts', cap: 'Its neighbor is wide.', side: 1 } ] },
    { id: 'tiny', h: 'Tiny', b: [ { img: 'beads', cap: 'Only 322 pixels wide.' }, { img: 'a1wire', cap: '514 pixels wide.' }, { img: 'exchange', cap: '536 pixels wide.' } ] },
    { id: 'square', h: 'Square', b: [ { img: 'earthrise', cap: 'Earthrise.' }, { img: 'marble', cap: 'The whole Earth.' }, { img: 'boot', cap: 'A print.' }, { img: 'jump', cap: 'A jump.' }, { img: 'foil', cap: 'A photo without a word of text around it. This caption is long on purpose, so it takes several lines on a phone and at least two on a computer, and it can be seen whether everything under it moves down as it should.' } ] },
  ] },
{ slug: 'numbers', h: 'Numbers', date: '2026-01-23', cover: { img: 't_calc', at: 50 },
  src: { pi: W('Pi', 'The first digits are 3.14159.'), light: W('Speed of light', 'Exactly 299 792 458 meters per second.') },
  chapters: [
    { id: 'big', h: '1 000 000 000', b: [ 'A million seconds is eleven and a half days. A billion is almost 32 years.', 'Light goes [299 792 458 meters](^light) in one second. Here is a number without a gap: 3.14159265358979323846264338327950288419716939937510582097494459230781640628620899.', { bars: 'How long light needs', rows: [['From the Moon', 1.28, '1.3 seconds'], ['From the Sun', 499, '8 minutes 19 seconds'], ['From Neptune', 15000, 'about 4 hours']] } ] },
    { id: 'table', h: 'A wide table', b: [ { table: [['Planet', 'Diameter, km', 'Day', 'Year', 'Moons', 'From the Sun, million km'], ['Mercury', '4 879', '59 days', '88 days', '0', '58'], ['Venus', '12 104', '243 days', '225 days', '0', '108'], ['Earth', '12 756', '24 hours', '365 days', '1', '150'], ['Mars', '6 792', '25 hours', '687 days', '2', '228'], ['Jupiter', '142 984', '10 hours', '12 years', 'more than 90', '778'], ['Saturn', '120 536', '11 hours', '29 years', 'more than 200', '1 432'], ['Uranus', '51 118', '17 hours', '84 years', 'about 30', '2 867'], ['Neptune', '49 528', '16 hours', '165 years', '16', '4 515']] } ] },
    { id: 'pi', h: '3.14', b: [ 'The [most famous number](^pi) never ends and never repeats.' ] },
  ] },
{ slug: 'title', h: 'What a Very Long Title Looks Like When It Doesn’t Fit on One Line of a Phone', date: '2025-11-11', cover: { img: 't_tram', at: 55 }, src: { rail: W('Longest words', 'Long words in different languages.') },
  chapters: [
    { id: 'first', h: 'This Chapter Has a Title That Is Longer than Most Paragraphs and Still Goes On', b: [ `The German language builds [long words](^rail) from short ones: ${long}, a captain of the Danube Steamship Company.`, { h: 'A subheading that is also much too long to stand on one line anywhere' }, 'A short line.', { img: 't_train', cap: 'A fast train.' } ] },
    { id: 'word', h: long, b: [ 'One word is the whole title of this chapter.' ] },
    { id: 'no', h: 'No', b: [ 'Two letters.' ] },
    { id: 'last', h: 'The Last Chapter, with a Title That Has a Comma, a “Quote”, a Question? And an Exclamation!', b: [ 'The end.' ] },
  ] },
{ slug: 'experiments', h: 'Try It Yourself', date: '2025-10-04', cover: { img: 'n_dsn', at: 40 }, src: {},
  chapters: [
    { id: 'light', h: 'Light', b: [ { sim: 'exposure', cap: 'How long the camera looks.' }, { sim: 'shadows', cap: 'One sun or two lamps.' }, { sim: 'ping', cap: 'A beam to the Moon and back.' } ] },
    { id: 'motion', h: 'Motion', b: [ { sim: 'fall', cap: 'A ball on the Earth and on the Moon.' }, { sim: 'parallax', cap: 'Near and far.' } ] },
    { id: 'compare', h: 'Before and after', b: [ { cmp: ['mountA', 'mountB'], ar: '1652/1536', lab: ['With', 'Without'], cap: 'The same hills.' }, { cmp: ['flagA2', 'flagB2'], ar: '1660/1600', lab: ['Hand up', 'Hand down'], cap: 'The flag stands still.' }, { cmp: ['art193', 'art192'], ar: 1700 / 1134, lab: ['Short', 'Long'], cap: 'Two times of exposure.' }, { cmp: ['kaguya', 'apollo15'], ar: 1700 / 1272, lab: ['Map', 'Photo'], cap: 'A mountain on the Moon.' } ] },
  ] },
{ slug: 'links', h: 'Everything Is Connected', date: '2025-08-16', cover: { img: 't_library', at: 50 },
  src: Object.fromEntries(['Coffee', 'Printing press', 'Glass', 'Telescope', 'Galileo Galilei', 'Pendulum clock', 'Longitude', 'Marine chronometer', 'Railway time', 'Time zone', 'Telegraphy', 'Internet'].map((t, i) => ['k' + i, W(t, `More about it: ${t.toLowerCase()}. ` + (i % 4 ? 'A short note.' : 'This note is long, so its window has to scroll. '.repeat(24)))]).concat(WINDOWS)),
  chapters: [
    { id: 'chain', h: 'The chain', b: [
      '[Coffee](^k0) woke Europe up, [the printing press](^k1) gave it something to read, and [glass](^k2) gave old readers their eyes back. Two pieces of glass one behind the other made [the first telescope that anybody pointed at the sky for more than a moment and then wrote about](^k3), and [Galileo](^k4) saw that Jupiter has moons.',
      'He also looked at a swinging lamp. From it came [the pendulum clock](^k5). On a ship it didn’t work, so nobody knew [how far east or west they were](^k6). [A](^k7) carpenter solved it with [a watch](^k7).',
      'Then trains needed [one time for all stations](^k8), and the world got [its zones](^k9). News went ahead of the trains [by wire](^k10). What came of the wires [is what you are reading this on](^k11). And back to [the start](#links-chain) or [on to the end](#links-end).' ] },
    { id: 'windows', h: 'Every kind of window', b: [
      'A window with [one word](^w1), with [a long text](^w2), with [a table](^w3), with [a wide table](^w4), with [a photo](^w5), with [a tall photo](^w6), with [a tiny photo](^w7), with [three photos](^w8), with [a video](^w9), with [a YouTube video](^w10), with [a sound](^w11), with [a quote](^w12), with [a list](^w13), with [a book](^w14), with [a film](^w15), with [bars](^w16), with [everything at once](^w17), and [without a way out to a source](^w18).' ] },
    { id: 'end', h: 'The end', b: [ '[Coffee](^k0).' ] },
  ] },
];
