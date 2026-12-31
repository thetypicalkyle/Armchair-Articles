const W = (t, note) => [`Wikipedia: ${t}`, `https://en.wikipedia.org/wiki/${t.replace(/ /g, '_')}`, note];
export default [
{ slug: 'bridges', h: 'Why Bridges Fall', date: '2026-12-20', cover: 'Tacoma Narrows Bridge collapse 1940',
  src: {
    tacoma: W('Tacoma Narrows Bridge (1940)', 'The bridge opened on 1 July 1940 and fell on 7 November of the same year, in a wind of about 64 kilometers an hour.'),
    tay: W('Tay Bridge disaster', 'The middle part of the bridge fell in a storm on 28 December 1879 while a train was crossing it. Nobody on the train survived.'),
    quebec: W('Quebec Bridge', 'The bridge fell twice while it was being built, in 1907 and in 1916.'),
    millennium: W('Millennium Bridge, London', 'It opened on 10 June 2000, was closed two days later and opened again in 2002 with dampers.'),
    flutter: W('Aeroelasticity', 'Flutter is a motion that feeds itself: the movement changes the air flow, and the air flow makes the movement stronger.'),
    silver: W('Silver Bridge', 'It fell on 15 December 1967. The cause was a crack about 2.5 millimeters deep in one link of the chain. 46 people died.'),
  },
  chapters: [
    { id: 'wind', h: 'The wind', b: [
      'On the morning of 7 November 1940 a bridge near the city of Tacoma began to twist. It was four months old and [the third longest suspension bridge in the world](^tacoma). The wind was strong but not unusual, about 64 kilometers an hour.',
      { want: 'Tacoma Narrows Bridge twisting', cap: 'The road twists shortly before the fall, 7 November 1940' },
      'The road rose on one side and sank on the other, then changed sides. This went on for about an hour. Then the middle of the bridge broke off and fell into the water. The only victim was a dog that was left in a car.',
      'Drivers had known for months that something was wrong. The road moved up and down even in a light wind, and people called the bridge Galloping Gertie. Some came on purpose to ride over the waves.',
      { quote: 'I drive over it twice a week, and twice a week I am at sea.', by: 'A made up driver, for the test' },
      { h: 'What the engineers missed' },
      'The bridge was strong enough to carry the cars and strong enough to stand against the wind. But its sides were solid plates and not open trusses, and the road was very narrow for its length. The wind could not pass through, so it broke into swirls above and below.',
      'At first the swirls only shook the road. When it began to twist, the twisting itself changed the flow of the air, and [each turn made the next one stronger](^flutter). This is called flutter. It was known from the wings of airplanes, and nobody had looked for it in a bridge.',
      { bars: 'Width of the road compared with its length', rows: [['Golden Gate Bridge', 21, '1 to 47'], ['Tacoma Narrows, 1940', 14, '1 to 72'], ['Tacoma Narrows, 1950', 21.5, '1 to 47']], s: 'tacoma' },
      'After Tacoma, models of large bridges were tested in wind tunnels. The new bridge at the same place opened in 1950, wider, heavier and with openings in the road.',
    ] },
    { id: 'storm', h: 'The storm', b: [
      'Sixty years earlier the wind had already brought down a bridge. The railway bridge over the river Tay in Scotland was [more than three kilometers long](^tay). On 28 December 1879, in a storm, its highest part fell together with a train.',
      { want: 'Tay Bridge after the collapse 1880', cap: 'The bridge after the disaster, January 1880', side: 1 },
      { want: 'Tay Bridge piers fallen girders', cap: 'Piers that lost their upper part', side: 1 },
      'The investigation found bad iron, bad work and a design that hardly counted the wind at all. The designer, Thomas Bouch, had been knighted for the bridge half a year before. He died ten months after the fall.',
    ] },
    { id: 'weight', h: 'The weight', b: [
      'The bridge at Quebec was to have the longest span in the world. During the work the engineers made it longer and [did not count its weight again](^quebec). The steel already bent when the chief engineer, in New York, sent a telegram to stop. It didn’t reach the workers in time. On 29 August 1907 the southern half fell in 15 seconds. 75 people died.',
      { want: 'Quebec Bridge collapse 1907 wreck', cap: 'What was left of the southern half' },
      'In 1916 the new middle part was lifted from boats, slipped and fell into the river. 13 more people died. The bridge opened in 1919 and is still in use.',
    ] },
    { id: 'crack', h: 'The crack', b: [
      'The Silver Bridge over the Ohio hung on chains made of long steel links, only two in each pair. On 15 December 1967, in the evening traffic, [one link broke](^silver), and the whole bridge went down in less than a minute.',
      'The crack that began it was 2.5 millimeters deep. It could not be seen without taking the joint apart. After this the United States began to inspect all their road bridges on a schedule.',
      { table: [['Bridge', 'Year', 'Cause', 'Victims'], ['Tay', '1879', 'Wind, bad iron', 'about 75'], ['Quebec', '1907', 'Its own weight', '75'], ['Tacoma Narrows', '1940', 'Flutter', 'a dog'], ['Silver Bridge', '1967', 'A crack', '46']] },
    ] },
    { id: 'steps', h: 'The steps', b: [
      'Nobody was hurt on the Millennium Bridge in London. When it opened in June 2000, it [began to sway under the people](^millennium). They changed their step to keep their balance, all in the same rhythm, and that pushed the bridge further.',
      { want: 'Millennium Bridge London', cap: 'The bridge leads from St Paul’s Cathedral to the Tate Modern' },
      'It was closed after two days. Nearly two years went into dampers, the same kind of device that stops a door from slamming. Since then it stands still.',
    ] },
  ] },
{ slug: 'pole', h: 'Race to the South Pole', date: '2026-11-08', cover: { img: 'n_pole1911', at: 18 },
  src: {
    am: W('Roald Amundsen', 'He told his crew that they were going south only on the way, at Madeira.'),
    exp: W("Amundsen's South Pole expedition", 'The party of five reached the pole on 14 December 1911 and came back to the base on 25 January 1912.'),
    scott: W('Terra Nova Expedition', 'Scott and four others reached the pole on 17 January 1912. All five died on the way back.'),
    station: W('Amundsen–Scott South Pole Station', 'People have lived at the pole all year round since 1956.'),
    oates: W('Lawrence Oates', 'He left the tent on 16 or 17 March 1912 and was never found.'),
  },
  chapters: [
    { id: 'telegram', h: 'The telegram', b: [
      'Roald Amundsen had borrowed the ship Fram to go to the North Pole. In September 1909 two Americans said they had already been there. He kept quiet, sailed as planned and [turned south](^am). In October 1910 Robert Scott, on his way to Antarctica, read a telegram: “Beg leave to inform you Fram proceeding Antarctic”.',
      { want: 'Fram ship Antarctica', cap: 'The Fram in the Bay of Whales' },
    ] },
    { id: 'dogs', h: 'Dogs and ponies', b: [
      { list: ['97 dogs on the Fram', '19 ponies on the Terra Nova', 'three motor sledges'] },
      'Amundsen took dogs, furs and men who had been on skis since childhood. Scott took ponies, motor sledges, some dogs and in the end mostly his own men, who pulled the sledges themselves.',
      { want: 'Terra Nova expedition motor sledge', cap: 'One of the three motor sledges. One sank through the ice during unloading', side: 1 },
      { want: 'Terra Nova expedition ponies', cap: 'Ponies on the way to the south', side: 1 },
      { table: [['', 'Amundsen', 'Scott'], ['Start', '19 October 1911', '1 November 1911'], ['At the pole', '14 December 1911', '17 January 1912'], ['Back at the base', '25 January 1912', 'never']] },
    ] },
    { id: 'pole', h: 'Ninety degrees south', b: [
      'On 14 December 1911 the sledges stopped. Five men held the flag together, because [all of them had risked their lives](^exp). They spent three days measuring, left a tent with a letter to the king of Norway and asked Scott to deliver it.',
      { img: 'n_pole1911', cap: 'Amundsen, Hanssen, Hassel and Wisting at the tent. The fifth, Bjaaland, took the photo' },
      'Scott found the tent 34 days later. “Great God! this is an awful place”, he wrote in his diary.',
      { want: "Scott's party at the South Pole", cap: 'Scott’s party at the pole, 18 January 1912. The camera was released with a string' },
    ] },
    { id: 'back', h: 'The way back', b: [
      'Edgar Evans died first, on 17 February. A month later Lawrence Oates, whose feet were frozen, [walked out of the tent into a blizzard](^oates). The last three stopped on 19 March, 18 kilometers from a depot with food and fuel. A storm kept them in the tent, and the last entry in the diary is from 29 March.',
      'A search party found the tent in November. Next to the bodies lay 16 kilograms of stones that they had pulled along to the end. Among them were prints of a plant that showed that Antarctica had once been warm.',
      { card: 'book', h: 'The Worst Journey in the World', by: 'Apsley Cherry-Garrard, 1922', text: 'Written by one of the men who found the tent.', url: 'https://en.wikipedia.org/wiki/The_Worst_Journey_in_the_World' },
    ] },
    { id: 'why', h: 'Why it ended this way', b: [
      'For many years the story was told as bad luck. The [weather was in fact unusually cold](^scott) in March 1912. But Scott also had less food at the depots, fuel that leaked from its cans, and a fifth man in a party planned for four. As told in the chapter [about the animals](#pole-dogs), most of the way his men were the engine.',
    ] },
    { id: 'now', h: 'The pole now', b: [
      'In 1956 an airplane landed at the pole. Since then [people have lived there without a break](^station), about 150 in summer and about 40 in winter, when no airplane can come for months.',
      { img: 'n_poleNow', cap: 'The station at the pole. It stands on legs so the snow can blow under it' },
    ] },
  ] },
{ slug: 'tea', h: 'Tea', date: '2026-10-02', cover: 'cup of tea black background',
  src: { tea: W('Tea', 'After water, tea is the most widely drunk drink in the world.') },
  chapters: [ { id: 'cup', h: 'One cup', b: [
      'All tea comes from one plant. Green, black, white and oolong are [the same leaves](^tea), picked at a different time and dried in a different way.',
      'Black tea needs boiling water. Green tea doesn’t: at 100 degrees it gets bitter, at 75 it doesn’t.',
      'That is all.' ] } ] },
];
