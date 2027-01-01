/* only for the test site: on the first visit some articles are already being read or finished, so all labels can be seen at once. After that they say what the visitor really does. The code of the site knows nothing of this file */
try {
  if (!localStorage.seeded) {
    const at = Date.now(),
      place = (id, i, part) => ({ id, i, k: 0, part, at });
    localStorage.seeded = 1;
    localStorage.start = 6;
    localStorage.places = JSON.stringify({
      pole: place('back', 2, 0.604),
      films: place('down', 0, 0.215),
      title: place('no', 0, 0.780),
      alphabet: place('ink', 0, 0.354),
    });
    localStorage.finished = JSON.stringify(['tea', 'shapes', 'links']);
  }
} catch {}
