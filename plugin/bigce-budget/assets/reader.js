/* BIG CE Budget — détection locale sur l'appareil, chargement à la demande.
 * Le moteur OCR embarqué est Tesseract.js 7.0.0. Voir vendor/NOTICE.txt. */
(() => {
  'use strict';
  const active = new Map();
  const formats = ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'data_matrix'];
  const fail = message => { throw new Error(message); };
  const aborted = () => new DOMException('Lecture annulée.', 'AbortError');
  function stop() {
    for (const session of active.values()) session.cancel();
  }

  // Un seul traitement par mode. Une annulation libère aussi le WebAssembly
  // et la copie du ticket dans le disque virtuel du worker.
  async function run(mode, assetBase, timeout, action) {
    active.get(mode)?.cancel();
    const base = new URL('vendor/', assetBase);
    if (base.origin !== location.origin) fail('Le lecteur doit être hébergé sur le même site que cette page.');
    let cancel;
    const stopped = new Promise((_, reject) => { cancel = reject; });
    const session = {
      cancelled: false, worker: null, root: base.href,
      check() { if (this.cancelled) throw aborted(); },
      cancel(reason) {
        this.cancelled = true;
        this.worker?.terminate();
        cancel(reason || aborted());
      },
      spawn(filename) {
        this.check();
        try { this.worker = new Worker(this.root + filename); }
        catch (_) { fail('Lecteur indisponible. Autorise les scripts du site ou essaie un autre navigateur.'); }
        return this.worker;
      }
    };
    active.set(mode, session);
    const timer = setTimeout(() => session.cancel(new Error('La lecture a pris trop de temps. Reprends une photo plus rapprochée.')), timeout);
    try { return await Promise.race([stopped, action(session)]); }
    finally {
      clearTimeout(timer);
      session.cancelled = true;
      session.worker?.terminate();
      if (active.get(mode) === session) active.delete(mode);
    }
  }

  async function validate(file) {
    if (!(file instanceof Blob) || !file.size) fail('Choisis une photo.');
    if (file.size > 20 * 1024 * 1024) fail('La photo dépasse 20 Mo. Réduis sa taille et réessaie.');
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const head = String.fromCharCode(...bytes);
    if (!head.startsWith('\xff\xd8\xff') && !head.startsWith('\x89PNG\r\n\x1a\n') &&
        !/^RIFF[\s\S]{4}WEBP/.test(head) && !/^.{4}ftyp(heic|heix|hevc|hevx|mif1|msf1|avif|avis)/s.test(head)) {
      fail('Format non reconnu. Choisis une photo JPEG, PNG ou WebP.');
    }
  }

  async function fingerprint(file) {
    if (!globalThis.crypto?.subtle) fail('Ouvre cette page en HTTPS pour scanner ton ticket.');
    const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  }

  // Les navigateurs modernes appliquent l'orientation EXIF au décodage.
  async function raster(file, mode, session) {
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('Photo illisible. Essaie de la reprendre ou de la convertir en JPEG.'));
        image.src = url;
      });
      session.check();
      const w = image.naturalWidth, h = image.naturalHeight;
      if (!w || !h || w * h > 64000000) fail('Dimensions non prises en charge. Recadre ta photo.');
      const receipt = mode === 'ocr';
      const scale = Math.min(
        receipt ? Math.max(1, Math.min(2, 1024 / w)) : 1,
        (receipt ? 3200 : 2200) / Math.max(w, h),
        Math.sqrt((receipt ? 3300000 : 2400000) / (w * h))
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
      if (!ctx) fail('Mémoire insuffisante. Réduis la taille de la photo.');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
      image.removeAttribute('src');
    }
  }

  async function prepare(canvas) {
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d');
    // Approximation de l'éclairage par cellule, puis interpolation des ombres.
    // Le contraste reste continu, sans seuil binaire qui effacerait des chiffres.
    const image = ctx.getImageData(0, 0, width, height);
    const p = image.data;
    const pitch = 80, cols = Math.ceil(width / pitch), rows = Math.ceil(height / pitch);
    const light = new Float32Array(cols * rows);
    const count = new Uint16Array(light.length);
    for (let y = 0, i = 0; y < height; ++y) {
      const row = Math.floor(y / pitch) * cols;
      for (let x = 0; x < width; ++x, i += 4) {
        const l = (77 * p[i] + 150 * p[i + 1] + 29 * p[i + 2]) >> 8;
        const k = row + Math.floor(x / pitch);
        p[i] = l;
        light[k] += l;
        ++count[k];
      }
    }
    for (let i = 0; i < light.length; ++i) light[i] = Math.max(135, light[i] / count[i]);
    for (let y = 0, i = 0; y < height; ++y) {
      const yf = Math.max(0, y / pitch - .5), iy = Math.floor(yf), fy = yf - iy;
      const a = iy * cols, b = Math.min(iy + 1, rows - 1) * cols;
      for (let x = 0; x < width; ++x, i += 4) {
        const xf = Math.max(0, x / pitch - .5), ix = Math.floor(xf), fx = xf - ix;
        const jx = Math.min(ix + 1, cols - 1);
        const upper = light[a + ix] * (1 - fx) + light[a + jx] * fx;
        const lower = light[b + ix] * (1 - fx) + light[b + jx] * fx;
        const bg = upper * (1 - fy) + lower * fy;
        p[i] = p[i + 1] = p[i + 2] = 241 + 1.8 * (p[i] - bg);
      }
    }
    ctx.putImageData(image, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) fail('Impossible de préparer cette photo. Essaie une image plus petite.');
    return new Uint8Array(await blob.arrayBuffer());
  }

  // Le protocole du worker 7.0.0 est utilisé directement pour permettre
  // l'annulation, même pendant le chargement du modèle. Aucun worker blob.
  async function init(session, report) {
    if (typeof WebAssembly !== 'object') fail('Le lecteur de tickets nécessite WebAssembly. Mets à jour ton navigateur.');
    const worker = session.spawn('worker.min.js');
    let job = 0;
    const rpc = (action, payload, transfer = []) => new Promise((resolve, reject) => {
      session.check();
      const jobId = 'bce-' + (++job);
      const error = () => reject(new Error(action === 'recognize'
        ? 'Le ticket est illisible. Reprends la photo bien à plat et sans reflet.'
        : 'Le lecteur de tickets n’a pas pu démarrer. Vérifie la connexion et réessaie.'));
      worker.onmessageerror = worker.onerror = error;
      worker.onmessage = ({ data: packet }) => {
        if (session.cancelled || packet.jobId !== jobId) return;
        if (packet.status === 'resolve') resolve(packet.data);
        else if (packet.status === 'reject') error();
        else if (packet.data?.status === 'recognizing text') {
          report(.32 + .66 * Math.min(1, packet.data.progress || 0), 'Lecture du ticket…');
        }
      };
      worker.postMessage({ workerId: 'bce', jobId, action, payload }, transfer);
    });
    // Échantillon wasm-feature-detect, validation seule, sans exécution.
    const simd = WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
    const corePath = session.root + (simd ? 'tesseract-core-simd-lstm.js' : 'tesseract-core-lstm.js');
    await rpc('load', { options: { corePath, lstmOnly: true } });
    report(.16, 'Chargement du français…');
    await rpc('loadLanguage', {
      langs: 'fra', options: { langPath: session.root, cacheMethod: 'none', gzip: true, lstmOnly: true }
    });
    report(.24, 'Préparation du lecteur…');
    await rpc('initialize', { langs: 'fra', oem: 1, config: {} });
    await rpc('setParameters', { params: {
      tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300'
    } });
    return rpc;
  }

  async function photo(file, session) {
    const canvas = await raster(file, 'ocr', session);
    try { return await prepare(canvas); }
    finally { canvas.width = canvas.height = 0; }
  }

  function ocr(file, progress, assetBase) {
    return run('ocr', assetBase, 90000, async session => {
      let done = 0;
      const report = (part, label) => {
        if (typeof progress === 'function' && !session.cancelled && part >= done) {
          done = part;
          progress(part, label);
        }
      };
      report(.01, 'Vérification de la photo…');
      await validate(file);
      session.check();
      report(.05, 'Préparation de la photo…');
      const [hash, image, rpc] = await Promise.all([fingerprint(file), photo(file, session), init(session, report)]);
      session.check();
      report(.32, 'Lecture du ticket…');
      const data = await rpc('recognize', {
        image, options: { rotateAuto: true }, output: { text: true }
      }, [image.buffer]);
      session.check();
      const text = (data.text || '').trim();
      if (!text) fail('Aucun texte détecté. Cadre le ticket en entier, bien éclairé.');
      report(1, 'Lecture terminée');
      return { text, confidence: Math.max(0, Math.min(100, Number(data.confidence) || 0)), hash };
    });
  }

  async function nativeCodes(canvas) {
    if (typeof BarcodeDetector !== 'function') return [];
    try {
      const supported = await BarcodeDetector.getSupportedFormats();
      const enabled = formats.filter(f => supported.includes(f));
      if (!enabled.length) return [];
      const codes = await new BarcodeDetector({ formats: enabled }).detect(canvas);
      return codes.filter(c => c.rawValue).map(c => ({ format: c.format, value: c.rawValue }));
    } catch (_) { return []; }
  }

  function decode(file, assetBase) {
    return run('codes', assetBase, 30000, async session => {
      await validate(file);
      session.check();
      const canvas = await raster(file, 'codes', session);
      try {
        const codes = await nativeCodes(canvas);
        session.check();
        if (codes.length) return codes;
        const worker = session.spawn('bce-codes.js');
        const { width, height } = canvas;
        const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
        return await new Promise((resolve, reject) => {
          worker.onmessage = event => resolve(event.data);
          worker.onerror = worker.onmessageerror = () => reject(new Error('Le lecteur de codes n’a pas pu démarrer. Vérifie la connexion et réessaie.'));
          worker.postMessage({ width, height, data, formats }, [data.buffer]);
        });
      } finally { canvas.width = canvas.height = 0; }
    });
  }

  globalThis.BCEReader = Object.freeze({ ocr, decode, stop });
})();
