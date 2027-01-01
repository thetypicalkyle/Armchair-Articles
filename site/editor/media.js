/* photos, videos, sounds and PDF files on their way from the computer into an article. Everything is made ready here, in the browser, and kept on this device until it is published */
import { nap, ROOT } from '../engine/core.js';
import { LIMITS } from './limits.js';
import { working } from './menus.js';
import { keepFile } from './store.js';
export { pickFiles, addPhoto, addVideo, addSound, addPdf, cutCover, photoByLink, PHOTOS };

const PHOTOS = 'image/jpeg,image/png,image/webp,image/avif,image/gif';
const pickFiles = (accept, multiple = false) =>
  new Promise(done => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept, multiple });
    i.onchange = () => done([...i.files]);
    i.oncancel = () => done([]);
    i.click();
  });
/* a name that follows from what is in the file: the same photo never lies there twice */
const nameFor = async (blob, kind) => {
  const sum = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return `${kind}-${[...new Uint8Array(sum, 0, 6)].map(b => b.toString(16).padStart(2, '0')).join('')}`;
};
const canvasOf = (w, h) =>
  Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
/* smaller by halves: in one large step fine lines get jagged */
const halved = (pic, w, h, W) => {
  while (w / 2 > W * 1.05) {
    const c = canvasOf(w / 2, h / 2);
    c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
    [pic, w, h] = [c, c.width, c.height];
  }
  return pic;
};
const blobOf = (c, type, quality) =>
  new Promise((ok, no) =>
    c.toBlob(b => (b ? ok(b) : no(Error('The browser could not save the photo.'))), type, quality),
  );
/* Safari can't write WebP and gives PNG, then it is a JPEG. Its address still ends with .webp: a browser looks into a picture and not at its name */
const light = async (c, quality) => {
  const b = await blobOf(c, 'image/webp', quality);
  return b.type === 'image/webp' ? b : blobOf(c, 'image/jpeg', quality + 0.02);
};
const resized = (pic, w, h, W, H) => {
  const c = canvasOf(W, H),
    g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(halved(pic, w, h, W), 0, 0, c.width, c.height);
  return c;
};
/* the three sizes the site asks for (photoFile in content.js). The answer: the name and the size of the photo */
const keepPhoto = async (name, pic, w, h) => {
  const k = Math.min(1, LIMITS.photoMost / w),
    [W, H] = [Math.round(w * k), Math.round(h * k)];
  for (const [end, wide, quality] of [
    ['', W, 0.84],
    ['-900', 900, 0.82],
    ['-300', 300, 0.78],
  ]) {
    const s = Math.min(1, wide / W);
    await keepFile(`media/web/${name}${end}.webp`, await light(resized(pic, w, h, W * s, H * s), quality));
  }
  return { name, size: [W, H] };
};
const addPhoto = async (file, name) => {
  let pic;
  try {
    pic = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw Error('This file is not a photo the browser can read. JPG, PNG and WebP work.');
  }
  const out = await keepPhoto(name || (await nameFor(file, 'photo')), pic, pic.width, pic.height);
  pic.close();
  return out;
};
/* only a site that allows it lets its photo be taken by a link, and most don't */
const photoByLink = async url => {
  try {
    const r = await fetch(url);
    if (!r.ok) throw 0;
    return await r.blob();
  } catch {
    throw Error(
      'That site does not let its photo be taken by a link. Open the photo there, press Copy image, and paste it here with Ctrl V.',
    );
  }
};
/* the pictures of a cover: two for the wheel and one for the card in a chat. at = which part from left to right stays */
const CUTS = [
  ['-cover.webp', 800, 1000, 0.8, 50],
  ['-cover-400.webp', 400, 500, 0.7, 50],
  ['-card.jpg', 1200, 630, 0.84, null],
];
const cutCover = async (blob, at = '50%', middle = 50) => {
  const pic = await createImageBitmap(blob),
    out = {};
  for (const [end, W0, H0, quality, y] of CUTS) {
    const small = end === '-card.jpg' ? 1 : Math.min(1, pic.width / W0, pic.height / H0),
      [W, H] = [Math.round(W0 * small), Math.round(H0 * small)],
      k = Math.max(W / pic.width, H / pic.height),
      whole = resized(pic, pic.width, pic.height, Math.max(W, pic.width * k), Math.max(H, pic.height * k)),
      c = canvasOf(W, H);
    c.getContext('2d').drawImage(
      whole,
      -Math.round(((whole.width - W) * parseFloat(at)) / 100),
      -Math.round(((whole.height - H) * (y ?? middle)) / 100),
    );
    out[end] = await (end.endsWith('.jpg') ? blobOf(c, 'image/jpeg', quality) : light(c, quality));
  }
  pic.close();
  return out;
};

/* one frame of a video, for its place on the page before it plays */
const firstFrame = async (blob, name) => {
  const v = document.createElement('video');
  v.muted = true;
  v.src = URL.createObjectURL(blob);
  const on = k =>
    Promise.race([
      new Promise(ok => v.addEventListener(k, () => ok(true), { once: true })),
      new Promise((_, no) =>
        v.addEventListener('error', () => no(Error('The browser can not play this video.')), { once: true }),
      ),
      nap(15000).then(() => Promise.reject(Error('The browser can not read this video.'))),
    ]);
  await on('loadeddata');
  const there = on('seeked');
  v.currentTime = Math.min(0.1, v.duration / 2);
  await there;
  const out = await keepPhoto(name, v, v.videoWidth, v.videoHeight);
  URL.revokeObjectURL(v.src);
  return out;
};
const MB = n => Math.round(n / 1e5) / 10 + ' MB';
/* a video in the common form (MP4, H.264) that is small enough stays as it is. Any other is made into it, and smaller, with the video parts of the browser itself (film.js, Mediabunny) */
const addVideo = async file => {
  const word = working('Looking at the video');
  try {
    const film = await import(ROOT + 'edit/film.js'),
      input = new film.Input({ source: new film.BlobSource(file), formats: film.ALL_FORMATS }),
      track = await input.getPrimaryVideoTrack().catch(() => null);
    if (!track) throw Error('There is no video in this file that the browser can read.');
    const long = await input.computeDuration(),
      plain = (await input.getFormat()) === film.MP4 && track.codec === 'avc';
    let blob = file;
    if (!plain || file.size > LIMITS.videoMost) {
      const room = (LIMITS.videoMost * 0.92 * 8) / long - 128e3,
        bitrate = Math.min(3.5e6, room);
      if (bitrate < 7e5)
        throw Error(
          `The video is too long for this site: at most about ${Math.floor((LIMITS.videoMost * 0.92 * 8) / 8.3e5 / 60)} minutes. Put it on YouTube, where it can be unlisted, and add it by its link.`,
        );
      const output = new film.Output({
          format: new film.Mp4OutputFormat({ fastStart: 'in-memory' }),
          target: new film.BufferTarget(),
        }),
        turn = await film.Conversion.init({
          input,
          output,
          video: { codec: 'avc', bitrate, ...(track.displayWidth > 1280 && { width: 1280 }) },
          audio: { codec: 'aac', bitrate: 128e3 },
        });
      if (!turn.isValid)
        throw Error('This browser can not remake the video. An MP4 file (H.264) works, or put it on YouTube.');
      turn.onProgress = p => word.say(`Making the video smaller, ${Math.round(p * 100)}%`);
      await turn.execute();
      blob = new Blob([output.target.buffer], { type: 'video/mp4' });
    }
    const name = await nameFor(blob, 'video'),
      face = await firstFrame(blob, 'p_' + name);
    await keepFile(`media/${name}.mp4`, blob);
    word.end(
      blob.size > LIMITS.videoWarn
        ? `The video takes ${MB(blob.size)}. The whole site has room for ${MB(LIMITS.site)}.`
        : '',
    );
    return { video: name, face };
  } catch (e) {
    word.end();
    throw e;
  }
};
const addSound = async file => {
  if (file.size > LIMITS.soundMost)
    throw Error(`The sound takes ${MB(file.size)}, the most is ${MB(LIMITS.soundMost)}.`);
  const end = /\.(mp3|m4a)$/i.exec(file.name)?.[1].toLowerCase();
  if (!end) throw Error('MP3 and M4A work on every device. Please save the sound in one of them.');
  const a = new window.Audio(URL.createObjectURL(file)),
    long = await new Promise((ok, no) => {
      a.onloadedmetadata = () => ok(a.duration);
      a.onerror = () => no(Error('The browser can not play this sound.'));
    }),
    name = `${await nameFor(file, 'sound')}.${end}`;
  await keepFile('media/' + name, file);
  return { file: name, long: Math.round(long) };
};
/* every page becomes a picture (pdf in inserts.js says why), and the file itself goes along */
const addPdf = async file => {
  if (file.size > LIMITS.pdfMost) throw Error(`The file takes ${MB(file.size)}, the most is ${MB(LIMITS.pdfMost)}.`);
  const word = working('Reading the PDF');
  try {
    const reader = await import(ROOT + 'edit/pdf.js');
    reader.GlobalWorkerOptions.workerSrc = ROOT + 'edit/pdf.worker.js';
    const doc = await reader
      .getDocument({ data: await file.arrayBuffer(), isEvalSupported: false })
      .promise.catch(e => {
        throw Error(
          e.name === 'PasswordException' ? 'This PDF has a password.' : 'This file is not a PDF the browser can read.',
        );
      });
    const name = await nameFor(file, 'pdf'),
      shown = Math.min(doc.numPages, LIMITS.pdfPages),
      faces = [];
    for (let k = 1; k <= shown; k++) {
      word.say(`Page ${k} of ${shown}`);
      const page = await doc.getPage(k),
        size = page.getViewport({ scale: 1 }),
        view = page.getViewport({ scale: 1300 / size.width }),
        c = canvasOf(view.width, view.height);
      await page.render({ canvas: c, viewport: view }).promise;
      faces.push(await keepPhoto(`${name}-${k}`, c, c.width, c.height));
    }
    await keepFile(`media/${name}.pdf`, file);
    word.end();
    return { file: name, pages: doc.numPages, shown, faces };
  } catch (e) {
    word.end();
    throw e;
  }
};
