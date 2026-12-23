// Small demos, one function per project. Each mounts on <div class="demo" data-demo="name">.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = new URL('.', document.currentScript.src);
  const sleep = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
  const colour = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Run once, the first time the element is properly on screen.
  const whenSeen = (el, fn) => {
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); }
    }, { threshold: .35 });
    io.observe(el);
  };
  // Animation loop that pauses while the element is off screen. step(dt) returns false to stop.
  const loop = (el, step) => {
    let id = 0, last = 0, alive = false, seen = false;
    const tick = t => {
      id = 0;
      const dt = last ? Math.min(.05, (t - last) / 1000) : 0;
      last = t;
      alive = step(dt) !== false;
      if (alive && seen) id = requestAnimationFrame(tick);
    };
    const wake = () => { if (alive && seen && !id) { last = 0; id = requestAnimationFrame(tick); } };
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; wake(); }, { threshold: .15 }).observe(el);
    return () => { alive = true; wake(); };
  };
  // Fixed random numbers, so a demo behaves the same way every time.
  const seeded = s => () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  /* The headline writes itself by speculative decoding. */
  const headline = async () => {
    const h = document.querySelector('[data-headline]');
    if (!h) return;
    const words = [...h.querySelectorAll('.w')], say = document.querySelector('[data-passes]'), again = document.querySelector('[data-again]');
    // draft: words the small model proposes. keep: how many the large model accepts. It then adds the next word itself.
    const plan = [
      { draft: [0, 1, 2, 3], keep: 4, add: 4 },
      { draft: [5, 6, 7, 8], keep: 4, add: 9 },
      { draft: [10, 11, 12], wrong: 'longer.', keep: 2, add: 12 },
    ];
    const play = async () => {
      again.hidden = true;
      words.forEach(w => { w.className = 'w wait'; delete w.dataset.wrong; });
      await sleep(350);
      for (const [n, p] of plan.entries()) {
        for (const [i, k] of p.draft.entries()) {
          if (p.wrong && i === p.keep) words[k].dataset.wrong = p.wrong; else words[k].className = 'w draft';
          await sleep(170);
        }
        await sleep(420);
        p.draft.forEach((k, i) => { words[k].className = i < p.keep ? 'w' : 'w no'; });
        await sleep(p.wrong ? 620 : 260);
        if (p.add !== undefined) {
          delete words[p.add].dataset.wrong;
          words[p.add].className = 'w added';
          await sleep(520);
          words[p.add].className = 'w';
        }
      }
      again.hidden = still;
    };
    again.addEventListener('click', play);
    if (!still) { try { await Promise.race([document.fonts.ready, sleep(1200)]); } catch {} await play(); }
  };

  const again = label => `<button type="button" class="replay" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9L20 8.5M20 3.5v5h-5"/></svg></button>`;
  const demos = {
    /* Speculative decoding: how draft accuracy changes the number of large-model passes. */
    draft(el) {
      const text = 'The train leaves at 9:40 and arrives at 11:05. From 9:40 to 10:00 is 20 minutes, and from 10:00 to 11:05 is 65 minutes. Adding them gives 85 minutes, so the trip takes 1 hour and 25 minutes.'.split(' ');
      const N = text.length, K = 4;
      el.innerHTML = `
        <div class="bar"><label class="range">Correct guesses <b></b><input type="range" min="30" max="95" step="5" value="60"></label>${again('Run again')}</div>
        <div class="words">${text.map(w => `<i>${w}</i>`).join(' ')}</div>
        <div class="key" aria-hidden="true"><span class="kept">Guessed by the small model</span><span class="big">Written by the large model</span></div>
        <div class="track" aria-hidden="true"><span>Large model alone</span><div>${'<i></i>'.repeat(N)}</div><span>With a small model</span><div data-run></div></div>
        <p class="result" aria-live="polite"></p>
        <p class="note">The small model drafts ${K} words at a time, and its own running time is not counted.</p>`;
      const [range, btn] = [el.querySelector('input'), el.querySelector('button')];
      const cells = [...el.querySelectorAll('.words i')], run = el.querySelector('[data-run]'), out = el.querySelector('.result'), val = el.querySelector('b');
      const rnd = seeded(1900), U = Array.from({ length: N }, () => Array.from({ length: K }, rnd));
      let job = 0;
      const play = async () => {
        const me = ++job, p = range.value / 100;
        val.textContent = `${range.value}%`;
        cells.forEach(c => c.className = ''); run.textContent = ''; out.textContent = '\u00a0';
        let pos = 0, pass = 0;
        while (pos < N) {
          const drafted = Math.min(K, N - pos);
          let kept = 0;
          while (kept < drafted && U[pass][kept] < p) kept++;
          for (let i = 0; i < drafted; i++) cells[pos + i].className = 'd';
          await sleep(170); if (me !== job) return;
          for (let i = 0; i < drafted; i++) cells[pos + i].className = i < kept ? 'k' : i === kept ? 'x' : '';
          run.append(document.createElement('i'));
          await sleep(170); if (me !== job) return;
          pos += kept;
          if (pos < N) cells[pos++].className = 'l';
          pass++;
        }
        out.textContent = `In this simplified example, the large model runs ${pass} times instead of ${N}.`;
      };
      val.textContent = `${range.value}%`;
      range.addEventListener('input', play);
      btn.addEventListener('click', play);
      whenSeen(el, () => typed.then(play));
    },

    /* EZPC: two phrases it gave for one bird, then the match rates from our report. */
    phrases(el) {
      el.innerHTML = `
        <p class="cap">Two of the ten reasons EZPC gave for calling one bird a Painted Bunting</p>
        <dl class="said">
          <div><dt>\u201ca whitish throat\u201d</dt><dd>Its strongest reason. The throat is labeled red.</dd></div>
          <div><dt>\u201ca web browser\u201d</dt><dd>Also in the top ten.</dd></div>
        </dl>
        <p class="cap" style="margin-top:1.6rem">How often the reasons match the labeled traits, over the whole test set</p>
        <ul class="rates" style="margin-top:.6rem" aria-label="How often the reasons match the labeled traits, over the whole test set">
          <li><span>The photo itself</span><b>24.3%</b><span style="--v:81%;--c:var(--accent)"></span></li>
          <li><span>Other photos of the same species</span><b>23.2%</b><span style="--v:77.3%;--c:var(--accent)"></span></li>
          <li><span>Random photos</span><b>12.7%</b><span style="--v:42.3%;--c:#9b9d9e"></span></li>
        </ul>
        <p class="note">Only the 60 bird-related phrases are counted${el.closest('.sheet') ? ', and “a whitish throat” matches only if the throat is labeled white' : ''}.</p>`;
      whenSeen(el, () => el.classList.add('in'));
    },

    /* TASC: shuffle the channels, compare an order-based measure with an order-free one. */
    channels(el) {
      const D = 48, W = 600, H = 190, bw = W / D;
      const rnd = seeded(36), x = Array.from({ length: D }, () => .12 + .42 * rnd());
      [[9, 1.0], [10, .92], [31, .82]].forEach(([i, v]) => { x[i] = v; });
      const spikes = new Set([9, 10, 31]);
      el.innerHTML = `
        <div class="bar"><button type="button" data-mix>Shuffle channels</button><button type="button" class="quiet" data-back>Original order</button></div>
        <svg class="chan" viewBox="0 0 ${W} ${H}" role="img" aria-label="Activation of 48 channels in one image patch, with a smoothed curve">
          ${x.map((v, i) => `<rect${spikes.has(i) ? ' class="spike"' : ''} width="${bw - 3}" height="${(v * 175).toFixed(1)}" y="${(H - v * 175).toFixed(1)}"/>`).join('')}<path/>
        </svg>
        <dl class="reads"><div><dt>Gap to the smoothed curve, used by the FFT score</dt><dd data-f></dd></div><div><dt>L1/L2 ratio, used by TASC</dt><dd data-t></dd></div></dl>
        <p class="note">48 example values, with the three largest in black. Shuffling changes only their order. The red curve shows the values after smoothing with an FFT. The ratio is scaled so that 1 means all channels are equally large.</p>`;
      const rects = [...el.querySelectorAll('rect')], path = el.querySelector('path'), f = el.querySelector('[data-f]'), t = el.querySelector('[data-t]');
      const smooth = a => { // discrete Fourier transform, Gaussian low-pass, inverse
        const s = Math.sqrt(D), out = new Array(D).fill(0);
        for (let k = 0; k < D; k++) {
          let re = 0, im = 0;
          for (let n = 0; n < D; n++) { const w = -2 * Math.PI * k * n / D; re += a[n] * Math.cos(w); im += a[n] * Math.sin(w); }
          const g = Math.exp(-.5 * (Math.min(k, D - k) / s) ** 2);
          for (let n = 0; n < D; n++) { const w = 2 * Math.PI * k * n / D; out[n] += g * (re * Math.cos(w) - im * Math.sin(w)) / D; }
        }
        return out;
      };
      let first;
      const show = order => {
        const a = order.map(i => x[i]), s = smooth(a);
        order.forEach((i, at) => { rects[i].style.transform = `translateX(${at * bw + 1.5}px)`; });
        const d = s.map((v, i) => `${i ? 'L' : 'M'}${((i + .5) * bw).toFixed(1)} ${(H - v * 175).toFixed(1)}`).join('');
        path.setAttribute('d', d); path.style.d = `path("${d}")`;
        const gap = a.reduce((q, v, i) => q + Math.abs(v - s[i]), 0) / D;
        const ratio = a.reduce((q, v) => q + v, 0) / D / Math.sqrt(a.reduce((q, v) => q + v * v, 0) / D);
        first ??= gap;
        f.textContent = gap.toFixed(3); f.className = Math.abs(gap - first) > 5e-4 ? 'moved' : '';
        t.textContent = ratio.toFixed(3); t.className = 'same';
      };
      const plain = x.map((_, i) => i), mix = seeded(23);
      const shuffled = () => { const o = [...plain]; for (let i = D - 1; i; i--) { const j = Math.floor(mix() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
      show(plain);
      el.querySelector('[data-mix]').addEventListener('click', () => show(shuffled()));
      el.querySelector('[data-back]').addEventListener('click', () => show(plain));
    },

    /* TurtleBot3: replay the recorded drive over our real map with a simulated LiDAR. */
    robot(el) {
      el.innerHTML = `
        <canvas class="room" role="img" aria-label="Floor map drawn cell by cell as the robot drives through the room"></canvas>
        <p class="note">Our map and the robot’s estimated path, 5 cm per cell. The scan shown during the drive is simulated.&nbsp;${again('Drive again')}</p>`;
      const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
      const W = 170, H = 131; // the saved map turned a quarter to fit a wide panel
      // Corner points of the path in the report figure, 5 px per cell, offset 3 cells from the map figure.
      const pts = [[457, 392], [476, 376], [528, 341], [500, 300], [452, 222], [420, 165], [400, 145], [384, 138], [370, 168], [350, 216], [347, 224], [332, 217], [318, 252], [307, 300], [270, 299], [235, 305], [218, 288], [201, 268], [222, 305], [246, 352], [264, 393], [285, 434], [305, 466], [303, 500], [305, 530], [270, 572], [213, 656], [197, 630], [184, 605], [193, 575], [201, 547], [212, 580], [222, 592], [248, 592], [262, 562], [283, 530], [300, 500], [304, 468], [328, 425], [350, 400], [410, 390], [474, 377]]
        .map(([a, b]) => [170 - (b / 5 + 3), a / 5 + 3]);
      const path = [];
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])));
        for (let k = 0; k < n; k++) path.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      }
      const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
      const bctx = buf.getContext('2d'), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
      const C = { free: rgb(colour('--free')), ink: rgb(colour('--ink')), panel: rgb(colour('--unknown')) };
      let truth, odds, at = 0, head = 0, hits = [];
      const scan = () => {
        const [px, py] = path[Math.floor(at)], [qx, qy] = path[Math.min(path.length - 1, Math.floor(at) + 3)];
        if (qx !== px || qy !== py) { const h = Math.atan2(qy - py, qx - px); head += Math.atan2(Math.sin(h - head), Math.cos(h - head)) * .35; }
        hits = [];
        for (let a = 0; a < 120; a++) {
          const w = head + a * Math.PI / 60, cx = Math.cos(w), cy = Math.sin(w);
          for (let r = 1; r < 70; r += .7) {
            const mx = px + cx * r | 0, my = py + cy * r | 0;
            if (mx < 0 || my < 0 || mx >= W || my >= H) break;
            const i = my * W + mx, v = truth[i];
            if (v === 1) break;
            if (v === 0) { odds[i] = Math.min(9, odds[i] + 3); hits.push([mx, my]); break; }
            odds[i] = Math.max(-4, odds[i] - 1);
          }
        }
      };
      const draw = () => {
        const im = bctx.createImageData(W, H);
        for (let i = 0; i < W * H; i++) {
          const c = odds[i] > 0 ? C.ink : odds[i] < 0 ? C.free : C.panel;
          im.data.set([c[0], c[1], c[2], 255], i * 4);
        }
        bctx.putImageData(im, 0, 0);
        const k = cv.width / W;
        ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height);
        const tone = colour('--accent');
        ctx.fillStyle = '#8b8e8f';
        hits.forEach(([x, y]) => ctx.fillRect(x * k, y * k, k * 1.3, k * 1.3));
        ctx.fillStyle = tone;
        ctx.strokeStyle = tone; ctx.lineWidth = k * .9; ctx.lineJoin = 'round';
        ctx.beginPath(); path.slice(0, Math.floor(at) + 1).forEach(p => ctx.lineTo(p[0] * k, p[1] * k)); ctx.stroke();
        const [x, y] = path[Math.min(path.length - 1, Math.floor(at))];
        ctx.beginPath(); ctx.arc(x * k, y * k, k * 2.6, 0, 7); ctx.fill();
        ctx.strokeStyle = colour('--free'); ctx.lineWidth = k * .8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x * k, y * k); ctx.lineTo((x + Math.cos(head) * 2) * k, (y + Math.sin(head) * 2) * k); ctx.stroke();
      };
      const wake = loop(cv, dt => {
        if (!truth) return true;
        const to = Math.min(path.length - 1, at + dt * 62);
        while (at < to) { at = Math.min(to, at + 1); scan(); }
        if (at >= path.length - 1) { hits = []; draw(); return false; }
        draw();
      });
      const start = () => {
        if (!truth) return;
        odds = new Int8Array(W * H); at = 0; hits = [];
        head = Math.atan2(path[3][1] - path[0][1], path[3][0] - path[0][0]);
        if (still) { for (; at < path.length - 1; at++) scan(); hits = []; draw(); } else { scan(); draw(); wake(); }
      };
      el.querySelector('button').addEventListener('click', start);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height).data;
        truth = new Uint8Array(W * H).fill(1); // 0 wall, 1 unknown, 2 free
        for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
          const v = d[(y * img.width + x) * 4];
          truth[x * W + (W - 1 - y)] = v < 60 ? 0 : v > 200 ? 2 : 1;
        }
        cv.width = W * 6; cv.height = H * 6;
        start();
      };
      img.src = new URL('map.png', root);
    },

    /* Deepfake detection: what the model put out for familiar and unfamiliar data. Counts read off the plots in our report. */
    outputs(el) {
      const sets = {
        seen: { from: -7.104, step: 0.2448, real: [1,0,3,2,4,8,22,28,38,50,37,77,80,67,87,85,89,97,78,62,58,68,45,48,50,41,36,43,22,21,16,13,6,7,3,2,2,2,1,1,0,0,0,0,0,0,0,0,0,0], fake: [0,0,0,0,0,0,0,1,3,3,1,4,7,4,5,8,9,14,15,11,13,31,36,19,39,36,31,40,46,45,46,51,51,65,75,69,87,96,102,101,75,74,66,49,39,26,7,6,1,2] },
        unseen: { from: -6.69, step: 0.2141, real: [0,0,0,0,0,3,5,2,7,27,25,31,38,52,64,95,95,110,99,103,125,115,124,116,92,107,99,77,74,68,49,43,45,25,25,15,14,12,6,6,1,2,2,1,1,0,0,0,0,0], fake: [1,0,0,0,0,1,1,0,0,3,13,10,16,23,37,52,56,66,76,87,123,119,118,118,133,142,118,119,120,104,86,94,82,70,72,66,63,66,70,46,41,18,16,14,12,5,2,2,2,2] },
      };
      const say = { seen: 'Real and synthetic faces are mostly separate.', unseen: 'Real and synthetic faces stay mixed together.' };
      el.innerHTML = `
        <div class="bar"><div class="pick" role="group" aria-label="Data shown to the model"><button type="button" aria-pressed="true">Datasets used in training</button><button type="button" aria-pressed="false">A dataset not used in training</button></div></div>
        <svg class="outs" viewBox="0 0 520 185" role="img" aria-label="Histogram of the model output for real and synthetic faces">
          <path fill="#9b9d9e" fill-opacity=".7"/><path fill="var(--accent)" fill-opacity=".62"/>
          <path d="M0 184H520" stroke="currentColor"/>
        </svg>
        <div class="ends" aria-hidden="true"><span>Model says real</span><span>Model says synthetic</span></div>
        <div class="key" aria-hidden="true"><span style="--c:#b9babb">Real faces</span><span style="--c:#b76e7a">Synthetic faces</span></div>
        <p class="result" aria-live="polite"></p>
        <p class="note">Output of an early model, before the new faces were added.</p>`;
      const [a, b] = el.querySelectorAll('path'), btns = [...el.querySelectorAll('button')], line = el.querySelector('.result');
      const X = v => (v + 7.2) / 12.6 * 520, sum = q => q.reduce((s, v) => s + v, 0);
      // one outline: left edge, bin width, then bar heights as a share of all photos
      const shape = (s, q) => [s.from, s.step, ...q.map(v => v / sum(q))];
      const outline = ([from, step, ...q]) => `M${X(from).toFixed(1)} 184` + q.map((v, i) => `V${(184 - v * 2450).toFixed(1)}H${X(from + step * (i + 1)).toFixed(1)}`).join('') + 'V184Z';
      let now = null, id = 0;
      const show = key => {
        const to = [shape(sets[key], sets[key].real), shape(sets[key], sets[key].fake)], from = now || to, t0 = performance.now();
        btns.forEach((x, i) => x.setAttribute('aria-pressed', (i === 0) === (key === 'seen')));
        line.textContent = say[key];
        cancelAnimationFrame(id);
        const step = t => {
          const p = still ? 1 : clamp((t - t0) / 600, 0, 1), e = p * p * (3 - 2 * p);
          now = to.map((q, k) => q.map((v, i) => from[k][i] + (v - from[k][i]) * e));
          a.setAttribute('d', outline(now[0])); b.setAttribute('d', outline(now[1]));
          if (p < 1) id = requestAnimationFrame(step);
        };
        step(t0);
      };
      btns[0].addEventListener('click', () => show('seen'));
      btns[1].addEventListener('click', () => show('unseen'));
      show('seen');
    },

    /* Panorama: an earlier result and the final one. */
    panorama(el) {
      el.innerHTML = `
        <div class="bar"><div class="pick" role="group" aria-label="Result to show"><button type="button" aria-pressed="false">Earlier result</button><button type="button" aria-pressed="true">Final result</button></div></div>
        <div class="pano"><img alt="Earlier result: the photos at both ends stretch out like a fan, and some photos are missing" loading="lazy" width="900" height="1024"><img class="on" alt="Final result: ten photos of a room joined into one wide panorama" loading="lazy" width="1500" height="670"></div>
        <p class="note">Both results start from the same ten photos. The earlier one left out some that grew too large.</p>`;
      const [a, b] = el.querySelectorAll('img'), [p, q] = el.querySelectorAll('button');
      a.src = new URL('pano-first.jpg', root); b.src = new URL('pano-final.jpg', root);
      const pick = first => { a.classList.toggle('on', first); b.classList.toggle('on', !first); p.setAttribute('aria-pressed', first); q.setAttribute('aria-pressed', !first); };
      p.addEventListener('click', () => pick(true)); q.addEventListener('click', () => pick(false));
      pick(false);
    },

    /* SRCNN: the output is split into equal runs of positions, one per thread. */
    threads(el) {
      const W = 36, H = 21, N = W * H;
      el.innerHTML = `
        <div class="bar"><label class="range">CPU threads <b></b><input type="range" min="1" max="8" step="1" value="4"></label>${again('Run again')}</div>
        <canvas class="threads" width="${W * 16}" height="${H * 16}" role="img" aria-label="Output image filled in by several threads at once"></canvas>
        <p class="result" aria-live="polite"></p>
        <p class="note">Each square is one position in the output image. Every thread takes its own share.</p>`;
      const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), range = el.querySelector('input');
      let done = 0;
      const draw = () => {
        const n = +range.value, share = Math.ceil(N / n), k = 16;
        ctx.clearRect(0, 0, cv.width, cv.height);
        for (let i = 0; i < N; i++) {
          const th = Math.floor(i / share), at = i - th * share;
          ctx.fillStyle = at < done - 1 ? colour(th % 2 ? '--done-b' : '--done-a') : at < done ? colour('--accent') : '#f1f3f3';
          ctx.fillRect(i % W * k + 1, Math.floor(i / W) * k + 1, k - 2, k - 2);
        }
        return done < share + 1;
      };
      const wake = loop(cv, dt => { done += dt * N / 6; return draw(); });
      const start = () => {
        const n = +range.value;
        el.querySelector('b').textContent = n;
        el.querySelector('.result').textContent = n === 1 ? `One thread computes all ${N} positions.` : `${n} threads, up to ${Math.ceil(N / n)} positions each.`;
        done = still ? N + 2 : 0; draw(); if (!still) wake();
      };
      range.addEventListener('input', start);
      el.querySelector('button').addEventListener('click', start);
      start();
    },
  };

  /* The picture tiles on the home page: one project open at a time. */
  const desk = document.querySelector('.desk');
  if (desk) {
    const tabs = [...desk.querySelectorAll('.tile')], sheets = [...desk.querySelectorAll('.sheet')];
    const open = id => {
      if (!sheets.some(s => s.id === id)) return false;
      sheets.forEach(s => { s.hidden = s.id !== id; });
      tabs.forEach(t => t.hash === '#' + id ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
      return true;
    };
    const strip = desk.querySelector('.tiles');
    const reveal = () => { // on a phone the tiles scroll sideways, so keep the chosen one in view
      const t = desk.querySelector('[aria-current]');
      strip.scrollTo({ left: t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2, behavior: still ? 'instant' : 'smooth' });
    };
    tabs.forEach(t => t.addEventListener('click', e => {
      e.preventDefault();
      open(t.hash.slice(1));
      history.replaceState(null, '', t.hash);
      reveal();
    }));
    const follow = () => { if (open(location.hash.slice(1))) { desk.scrollIntoView({ block: 'start', behavior: 'instant' }); reveal(); } };
    addEventListener('hashchange', follow);
    follow();
  }

  const typed = headline();
  document.querySelectorAll('[data-demo]').forEach(el => demos[el.dataset.demo]?.(el));
})();
