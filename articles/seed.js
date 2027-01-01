/* only for the test site: the made up reading places and marks of its first days are forgotten once, so every label says what the visitor really did. The code of the site knows nothing of this file */
try {
  if (localStorage.seeded) for (const k of ['seeded', 'places', 'finished']) localStorage.removeItem(k);
} catch {}
