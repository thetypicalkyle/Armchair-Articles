/* Version 2 of the Moon article, for the test: nine chapters instead of fourteen, in a new order, made from the blocks of version 1. from = the chapters it is put together from */
export default {
  date: '2026-12-31',
  chapters: [
    { id: 'race', h: 'Гонка к Луне', from: ['race', 'road'] },
    { id: 'flight', h: '«Аполлон-11»', from: ['flight', 'moonwalk'] },
    { id: 'landings', from: ['landings'] },
    { id: 'hoax', from: ['hoax'] },
    { id: 'kubrick', from: ['kubrick'] },
    { id: 'photos', h: 'Фотографии и пыль', from: ['photos', 'dust'] },
    { id: 'dangers', from: ['dangers'] },
    { id: 'evidence', from: ['evidence'] },
    { id: 'return', h: 'Почему не летали и как вернулись', from: ['stopped', 'return', 'unknown'] },
  ],
};
