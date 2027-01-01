/* every limit of the editor in one place. They are proposals of the report on extreme articles and are still being settled, so nothing else in the code knows a number of its own.
   warn = a word beside the field, writing goes on. stop = it can't be published like this (check.js) */
export { LIMITS };

const LIMITS = {
  title: 80 /* letters: four lines on a phone */,
  chapter: 60 /* two lines in the list on a phone */,
  word: 13 /* a longer word in a title is broken on a phone */,
  caption: 300,
  photoWide: 900 /* pixels, a smaller photo is soft */,
  photoForm: [1 / 2, 3] /* wide : high, beyond that the photo is cropped */,
  photoMost: 1700 /* pixels, larger ones are made smaller */,
  videoWarn: 10e6 /* bytes */,
  videoMost: 24e6,
  soundMost: 24e6,
  pdfMost: 24e6,
  pdfPages: 30 /* shown in the article, the rest is in the file */,
  site: 1e9 /* bytes, GitHub allows no more */,
  /* folders of the site, no article can have such an address */
  taken: ['articles', 'media', 'fonts', 'style', 'edit', 'wheel', 'bubble'],
};
