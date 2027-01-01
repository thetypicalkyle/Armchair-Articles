/* Small experiments. All numbers come from the same sources as the text. Labels are in English.
   draw returns true while something still moves. Otherwise the picture is drawn once and again only when the reader touches a control (experiment in blocks.js), so an experiment that stands still doesn't use the battery */
export { SIM };

const SIM = (() => {
  const F = (g, s, w = 400) => (g.font = `${w} ${s}px Jost,"Segoe UI",Arial,sans-serif`);
  const T = (g, t, x, y, s, c = '#f5f5f7', al = 'left', w = 400) => {
    F(g, s, w);
    g.fillStyle = c;
    g.textAlign = al;
    g.fillText(t, x, y);
  };
  const add = (c, h) => {
    const e = document.createElement('div');
    e.innerHTML = h;
    const n = e.firstElementChild;
    c.append(n);
    return n;
  };
  const btn = (c, t, f) => {
    const b = add(c, `<button class="btn">${t}</button>`);
    b.onclick = f;
    return b;
  };
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  return {
    /* Exposure: a window and stars in one scene */
    exposure(c) {
      const r = add(c, '<input type="range" min="0" max="100" value="12" aria-label="Exposure">'),
        o = add(c, '<output></output>');
      const R = rnd(77),
        st = Array.from({ length: 170 }, () => [R(), R() * 0.62, 0.25 + R() * 1.3]);
      const tone = v => Math.min(255, 255 * Math.pow(Math.min(1, v), 0.45));
      return {
        draw(g, W, H) {
          const e = Math.pow(2, (r.value / 100) * 9),
            t = e / 512;
          o.textContent = `Exposure ${t >= 0.3 ? t.toFixed(1) : '1/' + Math.round(1 / t)} s`;
          const sky = tone(0.00012 * e);
          g.fillStyle = `rgb(${sky},${sky},${sky})`;
          g.fillRect(0, 0, W, H);
          for (const [x, y, b] of st) {
            const v = tone(0.0014 * b * e);
            if (v > 34) {
              g.fillStyle = `rgba(255,255,255,${(v - 30) / 225})`;
              const s = H * 0.0026 * (1 + b * 0.6);
              g.beginPath();
              g.arc(x * W, y * H, s, 0, 7);
              g.fill();
            }
          }
          const gr = tone(0.0012 * e);
          g.fillStyle = `rgb(${gr},${gr},${gr})`;
          g.beginPath();
          g.moveTo(0, H * 0.8);
          g.quadraticCurveTo(W * 0.5, H * 0.7, W, H * 0.8);
          g.lineTo(W, H);
          g.lineTo(0, H);
          g.fill();
          const hx = W * 0.5,
            hw = Math.min(W * 0.3, H * 0.5),
            hy = H * 0.78,
            ho = tone(0.0022 * e);
          g.fillStyle = `rgb(${ho},${ho},${ho})`;
          g.fillRect(hx - hw / 2, hy - hw * 0.62, hw, hw * 0.62);
          g.beginPath();
          g.moveTo(hx - hw * 0.56, hy - hw * 0.6);
          g.lineTo(hx, hy - hw * 0.98);
          g.lineTo(hx + hw * 0.56, hy - hw * 0.6);
          g.fill();
          for (const s of [-1, 1]) {
            const x = hx + s * hw * 0.24 - hw * 0.13,
              y = hy - hw * 0.5,
              w = hw * 0.26,
              h = hw * 0.32;
            const p = (a, b, d) => {
              g.fillStyle = `rgb(${tone(a * e * 0.05)},${tone(b * e * 0.05)},${tone(d * e * 0.05)})`;
            };
            p(0.75, 0.75, 0.75);
            g.fillRect(x, y, w, h);
            p(0.26, 0.26, 0.26);
            g.fillRect(x, y, w * 0.22, h);
            g.fillRect(x + w * 0.78, y, w * 0.22, h);
            p(0.18, 0.18, 0.18);
            g.fillRect(x + w * 0.47, y, w * 0.06, h);
            g.fillRect(x, y + h * 0.46, w, h * 0.06);
          }
          const msg =
            e < 9
              ? 'Curtains and frame are visible. No stars.'
              : e < 90
                ? 'The window gets brighter, the first stars appear.'
                : 'Stars are visible. The window is a white spot.';
          T(g, msg, W * 0.04, H * 0.08, H * 0.034, '#fff', 'left', 600);
        },
      };
    },
    /* Fall from one meter */
    fall(c) {
      let t0 = performance.now();
      btn(c, 'Drop again', () => (t0 = performance.now()));
      const s = add(
        c,
        '<label style="display:flex;gap:.5em;align-items:center"><input type="checkbox"> slow the Earth recording 2.46 times</label>',
      ).firstElementChild;
      s.onchange = () => (t0 = performance.now());
      return {
        start() {
          t0 = performance.now() + 500;
        },
        draw(g, W, H) {
          const t = Math.max(0, (performance.now() - t0) / 1000),
            y0 = H * 0.2,
            y1 = H * 0.78,
            slow = s.checked;
          [
            ['Earth', slow ? 9.81 / 6.055 : 9.81, slow ? '1.11 s after slowing' : '0.45 s', '#a1a1a6'],
            ['Moon', 1.62, '1.11 s', '#f5f5f7'],
          ].forEach(([n, a, res, col], i) => {
            const x = W * (0.28 + 0.44 * i),
              d = Math.min(1, (a * t * t) / 2);
            g.strokeStyle = '#48484a';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(x - W * 0.16, y1 + H * 0.035);
            g.lineTo(x + W * 0.16, y1 + H * 0.035);
            g.stroke();
            g.setLineDash([4, 8]);
            g.beginPath();
            g.moveTo(x, y0);
            g.lineTo(x, y1);
            g.stroke();
            g.setLineDash([]);
            g.fillStyle = col;
            g.beginPath();
            g.arc(x, y0 + (y1 - y0) * d, H * 0.035, 0, 7);
            g.fill();
            T(g, n, x, H * 0.11, H * 0.045, '#fff', 'center', 600);
            if (d >= 1) T(g, res, x, H * 0.9, H * 0.042, col, 'center', 600);
          });
          T(g, '1 meter', W * 0.5, H * 0.5, H * 0.032, '#a1a1a6', 'center');
          return t < (slow ? 1.2 : 1.12);
        },
      };
    },
    /* Parallax: a near rock and a far mountain */
    parallax(c) {
      add(c, '<span>Camera position</span>');
      const r = add(c, '<input type="range" min="-100" max="100" value="-70" aria-label="Camera position">');
      let touched = false;
      r.oninput = () => (touched = true);
      return {
        start() {
          touched = false;
        },
        draw(g, W, H, t) {
          if (!touched) r.value = Math.sin(t * 0.8) * 80;
          const k = r.value / 100;
          g.fillStyle = '#000000';
          g.fillRect(0, 0, W, H);
          const hz = H * 0.56,
            mount = (d, a, off, col) => {
              g.fillStyle = col;
              g.beginPath();
              g.moveTo(-W, hz + 2);
              for (let x = -W; x <= 2 * W; x += W / 60) {
                const u = (x - off) / W;
                g.lineTo(
                  x + k * W * d,
                  hz -
                    H *
                      a *
                      Math.max(
                        0,
                        Math.exp(-((u - 0.32) ** 2) / 0.03) * 0.9 +
                          Math.exp(-((u - 0.78) ** 2) / 0.05) * 0.65 +
                          Math.sin(u * 23) * 0.02,
                      ),
                );
              }
              g.lineTo(2 * W, hz + 2);
              g.fill();
            };
          mount(0.004, 0.3, 0, '#8e8e93');
          g.fillStyle = '#aeaeb2';
          g.fillRect(0, hz, W, H - hz);
          const rock = (x, z, s, col) => {
            const X = W * 0.5 + (x * W + k * W * 0.32) * z,
              y = hz + (H - hz) * z * 0.55,
              q = H * s * z;
            g.fillStyle = 'rgba(0,0,0,.55)';
            g.beginPath();
            g.ellipse(X + q * 0.9, y + q * 0.32, q * 1.2, q * 0.22, 0, 0, 7);
            g.fill();
            g.fillStyle = col;
            g.beginPath();
            g.moveTo(X - q, y + q * 0.35);
            g.lineTo(X - q * 0.7, y - q * 0.5);
            g.lineTo(X + q * 0.1, y - q * 0.9);
            g.lineTo(X + q * 0.8, y - q * 0.3);
            g.lineTo(X + q, y + q * 0.35);
            g.fill();
          };
          rock(-0.7, 0.22, 0.12, '#6e6e73');
          rock(0.8, 0.4, 0.11, '#636366');
          rock(-0.25, 0.7, 0.14, '#58585c');
          rock(0.35, 1.15, 0.16, '#48484a');
          T(g, 'Mountain 5 km away: barely moves', W * 0.03, H * 0.09, H * 0.034, '#fff', 'left', 600);
          T(g, 'Rock 10 m away: leaves the frame', W * 0.97, H * 0.96, H * 0.034, '#000000', 'right', 600);
          return !touched;
        },
      };
    },
    /* Shadows: one Sun or two spotlights */
    shadows(c) {
      let two = false;
      const a = btn(c, 'One Sun', () => (two = false)),
        b = btn(c, 'Two spotlights', () => (two = true));
      return {
        draw(g, W, H) {
          for (const [x, on] of [
            [a, !two],
            [b, two],
          ]) {
            x.style.background = on ? '#fff' : '#48484a';
            x.style.color = on ? '#1d1d1f' : '#fff';
          }
          const hz = H * 0.3;
          g.fillStyle = '#000000';
          g.fillRect(0, 0, W, H);
          g.fillStyle = '#98989d';
          g.fillRect(0, hz, W, H - hz);
          const P = (x, z) => [W * 0.5 + (x / z) * W * 0.9, hz + (H * 0.62) / z];
          const pts = [
            [-1.1, 1.5],
            [0.1, 1.15],
            [1.3, 1.7],
            [-0.5, 2.6],
            [1.7, 3.3],
            [-2.5, 3.2],
          ];
          const sh = (x, z, dx, dz, al) => {
            const [X, Y] = P(x, z),
              [A, B] = P(x + dx, z + dz),
              w = (H * 0.035) / z;
            g.fillStyle = `rgba(0,0,0,${al})`;
            g.beginPath();
            g.moveTo(X - w, Y);
            g.lineTo(A - (H * 0.035) / (z + dz), B);
            g.lineTo(A + (H * 0.035) / (z + dz), B);
            g.lineTo(X + w, Y);
            g.fill();
          };
          pts
            .sort((p, q) => q[1] - p[1])
            .forEach(([x, z]) => {
              if (two) {
                sh(x, z, 0.75, (-0.18 * z) / 1.4, 0.5);
                sh(x, z, -0.75, (-0.18 * z) / 1.4, 0.5);
              } else sh(x, z, 0.15, -0.42 * Math.min(1.1, z / 1.3), 0.85);
              const [X, Y] = P(x, z),
                h = (H * 0.32) / z,
                w = (H * 0.035) / z;
              g.fillStyle = '#f5f5f7';
              g.fillRect(X - w, Y - h, w * 2, h);
            });
          T(
            g,
            two ? 'Each post has two shadows' : 'Shadows go different ways, but each post has one',
            W * 0.03,
            H * 0.1,
            H * 0.036,
            '#fff',
            'left',
            600,
          );
        },
      };
    },
    /* Signal to the Moon in real time, distance to scale */
    ping(c) {
      let t0 = performance.now();
      btn(c, 'Send again', () => (t0 = performance.now()));
      add(c, '<span>Sizes and distance are to scale, time is real</span>');
      const D = 1.281;
      return {
        start() {
          t0 = performance.now() + 600;
        },
        draw(g, W, H) {
          const t = Math.max(0, (performance.now() - t0) / 1000),
            a = W * 0.07,
            b = W * 0.93,
            y = H * 0.5,
            s = (b - a) / 384400,
            k = Math.min(1, t / D),
            q = Math.min(1, Math.max(0, (t - D) / D));
          g.strokeStyle = '#48484a';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(a, y);
          g.lineTo(b, y);
          g.stroke();
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(a, y, 6371 * s, 0, 7);
          g.fill();
          g.fillStyle = '#c7c7cc';
          g.beginPath();
          g.arc(b, y, Math.max(3, 1737 * s), 0, 7);
          g.fill();
          T(g, 'Earth', a, y + H * 0.1, H * 0.036, '#fff', 'center', 600);
          T(g, 'Moon', b, y + H * 0.1, H * 0.036, '#fff', 'center', 600);
          const x = q > 0 ? b - (b - a) * q : a + (b - a) * k;
          if (q < 1 && t > 0) {
            g.strokeStyle = '#ffffff';
            g.lineWidth = H * 0.008;
            g.beginPath();
            g.moveTo(q > 0 ? Math.min(b, x + W * 0.04) : Math.max(a, x - W * 0.04), y);
            g.lineTo(x, y);
            g.stroke();
          }
          T(g, `${Math.min(2.56, t).toFixed(2)} s`, W * 0.5, H * 0.26, H * 0.13, '#fff', 'center', 600);
          T(
            g,
            q >= 1 ? 'Signal is back' : q > 0 ? 'Coming back' : 'Flying to the Moon',
            W * 0.5,
            H * 0.34,
            H * 0.036,
            '#a1a1a6',
            'center',
          );
          return q < 1;
        },
      };
    },
  };
})();
