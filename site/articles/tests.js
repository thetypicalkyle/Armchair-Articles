'use strict';
/* only for the test site: eleven more covers, so there is something to turn. Their articles are not in the site yet, so each of them opens the Moon article. mark = what the reader has done with it, made up here: new, read or the chapter where the reading stopped */
Object.assign(DIM, {
  t_bridge: [1024, 768],
  t_teapot: [898, 1024],
  t_keys: [1024, 768],
  t_light: [1024, 683],
  t_calc: [1024, 683],
  t_tram: [1024, 683],
  t_library: [1024, 682],
});
const TESTS = [
  ['Why Bridges Fall', 't_bridge', '35%', '2026-12-20', '20 December 2026', '5 chapters', 'new'],
  ['Race to the South Pole', 'n_pole1911', '18%', '2026-11-08', '8 November 2026', '6 chapters', 'read'],
  ['Tea', 't_teapot', '50%', '2026-10-02', '2 October 2026', '1 chapter', ''],
  ['An Alphabet of Everyday Things', 't_keys', '60%', '2026-09-14', '14 September 2026', '26 chapters', 'read'],
  ['The Light on the Rock', 't_light', '75%', '2026-07-02', '2 July 2026', '1 chapter', ''],
  ['Ten Films from the Moon', 'rover', '30%', '2026-05-19', '19 May 2026', '5 chapters', 2],
  ['Tall, Wide and Tiny', 'marble', '50%', '2026-03-05', '5 March 2026', '4 chapters', 3],
  ['Numbers', 't_calc', '50%', '2026-01-23', '23 January 2026', '3 chapters', ''],
  [
    'A Very Long Title That Doesn’t Fit on One Line',
    't_tram',
    '55%',
    '2025-11-11',
    '11 November 2025',
    '4 chapters',
    '',
  ],
  ['Try It Yourself', 'n_dsn', '40%', '2025-10-04', '4 October 2025', '3 chapters', 'read'],
  ['Everything Is Connected', 't_library', '50%', '2025-08-16', '16 August 2025', '3 chapters', 2],
];
