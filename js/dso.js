// Deep Sky Object renderer — nebulae, galaxies, clusters
// Sprites with type-specific colored textures + NASA Images API on click

(function () {
  const s = document.createElement('style');
  s.textContent = `
    .sky-label.dso-label {
      color: rgba(255,180,255,0.75);
      font-size: 9.5px;
      font-style: italic;
      letter-spacing: .05em;
    }
    .sky-label.dso-label.galaxy    { color: rgba(255,240,190,0.80); }
    .sky-label.dso-label.emission  { color: rgba(255,130,150,0.80); }
    .sky-label.dso-label.planetary { color: rgba(100,240,255,0.80); }
    .sky-label.dso-label.globular  { color: rgba(255,230,140,0.80); }
    .sky-label.dso-label.open      { color: rgba(160,205,255,0.75); }
    .sky-label.dso-label.supernova { color: rgba(255,160, 80,0.80); }
  `;
  document.head.appendChild(s);
})();

const DSO = {
  visible: true,
  sprites: [],
  labels:  [],
  appDiv:  null,

  // Visual config per type
  TYPE_CFG: {
    galaxy:    { r:255, g:238, b:195, baseOp:0.82 },
    emission:  { r:255, g: 70, b:110, baseOp:0.88 },
    planetary: { r: 60, g:230, b:255, baseOp:0.90 },
    globular:  { r:255, g:228, b:140, baseOp:0.82 },
    open:      { r:160, g:205, b:255, baseOp:0.72 },
    supernova: { r:255, g:130, b: 50, baseOp:0.85 },
  },

  TYPE_LABELS: {
    galaxy:    'Galaxy',
    emission:  'Emission Nebula',
    planetary: 'Planetary Nebula',
    globular:  'Globular Cluster',
    open:      'Open Cluster',
    supernova: 'Supernova Remnant',
  },

  // NASA search terms override for best image results
  NASA_QUERY: {
    'M31': 'Andromeda Galaxy M31',
    'M42': 'Orion Nebula M42',
    'M45': 'Pleiades star cluster',
    'M1':  'Crab Nebula M1',
    'M57': 'Ring Nebula M57',
    'M27': 'Dumbbell Nebula M27',
    'M13': 'Hercules Globular Cluster M13',
    'M51': 'Whirlpool Galaxy M51',
    'M87': 'M87 galaxy black hole',
    'NGC 3372': 'Carina Nebula',
    'NGC 7293': 'Helix Nebula Eye of God',
    'NGC 5128': 'Centaurus A galaxy',
    'NGC 5139': 'Omega Centauri globular',
    'NGC 7000': 'North America Nebula',
    'M16':  'Eagle Nebula Pillars of Creation',
    'M17':  'Omega Swan Nebula M17',
    'M104': 'Sombrero Galaxy M104',
    'LMC':  'Large Magellanic Cloud',
    'Rho Oph': 'Rho Ophiuchi colorful nebula',
    'Eta Car':  'Eta Carinae Nebula',
  },

  init(appDiv) {
    this.appDiv = appDiv;
    this._buildSprites();
  },

  // ── Canvas texture per DSO type ───────────────────────────────
  _createTex(type, angSizeMins) {
    const sz = 128, cx = sz / 2;
    const c  = document.createElement('canvas');
    c.width = c.height = sz;
    const ctx = c.getContext('2d');
    const cfg = this.TYPE_CFG[type] || this.TYPE_CFG.emission;
    const { r, g, b } = cfg;

    ctx.clearRect(0, 0, sz, sz);

    switch (type) {
      case 'galaxy': {
        // Elliptical glow tilted like a disk galaxy, bright core
        ctx.save();
        ctx.translate(cx, cx);
        ctx.rotate(Math.PI / 6);
        ctx.scale(1.0, 0.42);
        const gal = ctx.createRadialGradient(0,0,0, 0,0,cx);
        gal.addColorStop(0,    `rgba(${r},${g},${b},1.0)`);
        gal.addColorStop(0.18, `rgba(${r},${g},${b},0.85)`);
        gal.addColorStop(0.50, `rgba(${r},${g},${b},0.42)`);
        gal.addColorStop(0.80, `rgba(${r},${g},${b},0.15)`);
        gal.addColorStop(1,    `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = gal;
        ctx.beginPath(); ctx.arc(0, 0, cx, 0, Math.PI*2); ctx.fill();
        // Bright stellar core
        const core = ctx.createRadialGradient(0,0,0, 0,0,cx*0.12);
        core.addColorStop(0, 'rgba(255,255,248,1.0)');
        core.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.arc(0,0,cx*0.12,0,Math.PI*2); ctx.fill();
        ctx.restore();
        break;
      }
      case 'planetary': {
        // Ring with faint interior
        const ring = ctx.createRadialGradient(cx,cx,cx*0.25, cx,cx,cx*0.60);
        ring.addColorStop(0,    `rgba(${r},${g},${b},0.08)`);
        ring.addColorStop(0.28, `rgba(${r},${g},${b},0.92)`);
        ring.addColorStop(0.60, `rgba(${r},${g},${b},0.88)`);
        ring.addColorStop(0.80, `rgba(${r},${g},${b},0.35)`);
        ring.addColorStop(1,    `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = ring; ctx.fillRect(0, 0, sz, sz);
        // Faint interior fill
        const fill = ctx.createRadialGradient(cx,cx,0, cx,cx,cx*0.25);
        fill.addColorStop(0, `rgba(${r},${g},${b},0.22)`);
        fill.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = fill; ctx.fillRect(0, 0, sz, sz);
        // Central white dwarf star dot
        const star = ctx.createRadialGradient(cx,cx,0, cx,cx,3);
        star.addColorStop(0, 'rgba(255,255,255,0.95)');
        star.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = star; ctx.fillRect(0,0,sz,sz);
        break;
      }
      case 'globular': {
        // Dense bright core, decreasing density outward
        const glob = ctx.createRadialGradient(cx,cx,0, cx,cx,cx);
        glob.addColorStop(0,    `rgba(${r},${g},${b},1.0)`);
        glob.addColorStop(0.12, `rgba(${r},${g},${b},0.95)`);
        glob.addColorStop(0.35, `rgba(${r},${g},${b},0.60)`);
        glob.addColorStop(0.62, `rgba(${r},${g},${b},0.25)`);
        glob.addColorStop(0.88, `rgba(${r},${g},${b},0.08)`);
        glob.addColorStop(1,    `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = glob; ctx.fillRect(0, 0, sz, sz);
        // Add some star speckle hints in the outer halo
        for (let i = 0; i < 40; i++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = cx * (0.4 + Math.random() * 0.5);
          const sx = cx + Math.cos(ang) * dist;
          const sy = cx + Math.sin(ang) * dist;
          const sr = Math.random() * 1.5 + 0.4;
          ctx.fillStyle = `rgba(${r},${g},${b},${0.3+Math.random()*0.5})`;
          ctx.beginPath(); ctx.arc(sx,sy,sr,0,Math.PI*2); ctx.fill();
        }
        break;
      }
      case 'open': {
        // Loose scattered stars
        for (let i = 0; i < 55; i++) {
          const ang  = Math.random() * Math.PI * 2;
          const dist = Math.random() * cx * 0.9;
          const sx   = cx + Math.cos(ang) * dist;
          const sy   = cx + Math.sin(ang) * dist;
          const sr   = Math.random() * 2.5 + 0.5;
          const al   = 0.3 + Math.random() * 0.7;
          ctx.fillStyle = `rgba(${r},${g},${b},${al})`;
          ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI*2); ctx.fill();
        }
        // Faint cluster halo
        const halo = ctx.createRadialGradient(cx,cx,0, cx,cx,cx);
        halo.addColorStop(0, `rgba(${r},${g},${b},0.12)`);
        halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = halo; ctx.fillRect(0,0,sz,sz);
        break;
      }
      case 'supernova': {
        // Irregular filamentary shell
        const snr = ctx.createRadialGradient(cx,cx,cx*0.15, cx,cx,cx);
        snr.addColorStop(0,    `rgba(${r},${g},${b},0.35)`);
        snr.addColorStop(0.42, `rgba(${r},${g},${b},0.80)`);
        snr.addColorStop(0.70, `rgba(${r},${g},${b},0.45)`);
        snr.addColorStop(0.90, `rgba(${r},${g},${b},0.18)`);
        snr.addColorStop(1,    `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = snr; ctx.fillRect(0,0,sz,sz);
        // Filaments
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + 0.3;
          const r2  = cx * 0.55, r3 = cx * 0.85;
          ctx.strokeStyle = `rgba(${r},${g},${b},0.5)`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * r2, cx + Math.sin(ang) * r2);
          ctx.lineTo(cx + Math.cos(ang+0.3) * r3, cx + Math.sin(ang+0.3) * r3);
          ctx.stroke();
        }
        break;
      }
      default: // emission
      {
        // Multi-blob amorphous cloud
        const em = ctx.createRadialGradient(cx,cx,0, cx,cx,cx);
        em.addColorStop(0,    `rgba(${r},${g},${b},0.90)`);
        em.addColorStop(0.35, `rgba(${r},${g},${b},0.65)`);
        em.addColorStop(0.65, `rgba(${r},${g},${b},0.30)`);
        em.addColorStop(1,    `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = em; ctx.fillRect(0,0,sz,sz);
        // Secondary glow blobs for irregular shape
        [[0.35,0.35,0.38],[0.65,0.42,0.30],[0.45,0.68,0.32],[0.60,0.60,0.25]].forEach(([ox,oy,sz2]) => {
          const blob = ctx.createRadialGradient(sz*ox,sz*oy,0, sz*ox,sz*oy,sz*sz2);
          blob.addColorStop(0, `rgba(${r},${g},${b},0.45)`);
          blob.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = blob; ctx.fillRect(0,0,sz,sz);
        });
        // Faint blue reflection component in emission nebulae
        const blue = ctx.createRadialGradient(cx*0.7,cx*0.6,0, cx*0.7,cx*0.6,cx*0.4);
        blue.addColorStop(0, 'rgba(120,160,255,0.25)');
        blue.addColorStop(1, 'rgba(120,160,255,0)');
        ctx.fillStyle = blue; ctx.fillRect(0,0,sz,sz);
      }
    }
    return new THREE.CanvasTexture(c);
  },

  // ── Build all sprites ─────────────────────────────────────────
  _buildSprites() {
    DSO_DATA.forEach(([name, id, type, ra_h, dec_d, angSizeMins, desc]) => {
      const cfg  = this.TYPE_CFG[type] || this.TYPE_CFG.emission;
      const tex  = this._createTex(type, angSizeMins);
      const mat  = new THREE.SpriteMaterial({
        map: tex, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, opacity: cfg.baseOp
      });
      const spr = new THREE.Sprite(mat);

      // Scale: degrees → scene units (SKY_RADIUS=490, 1°=8.55 units).
      // Multiply by 1.6 so features are easily visible; clamp sensibly.
      const deg = angSizeMins / 60;
      const W   = Math.max(9, Math.min(60, deg * 8.55 * 1.6));
      spr.scale.set(
        W,
        type === 'galaxy' ? W * 0.48 : W,
        1
      );
      spr.userData = {
        type: 'dso', dsoType: type, name, id, ra_h, dec_d, desc,
        angSizeMins, typeLabel: this.TYPE_LABELS[type] || type
      };
      spr.visible = false;
      Sky.scene.add(spr);

      const lbl = document.createElement('div');
      lbl.className = `sky-label dso-label ${type}`;
      lbl.textContent = id || name;
      this.appDiv.appendChild(lbl);

      this.sprites.push(spr);
      this.labels.push(lbl);
    });
  },

  // ── Update positions ──────────────────────────────────────────
  update(date) {
    const lst = computeLST(date, Astro.lon);
    this.sprites.forEach(spr => {
      const { ra_h, dec_d } = spr.userData;
      const r = fastAltAz(ra_h, dec_d, Astro.lat, lst);
      spr.position.copy(Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 25));
      spr.visible = this.visible && r.alt > 0;
    });
  },

  updateLabels() {
    this.sprites.forEach((spr, i) => {
      const lbl = this.labels[i];
      if (!spr.visible) { lbl.style.display = 'none'; return; }
      const v = spr.position.clone().project(Sky.camera);
      if (v.z > 1) { lbl.style.display = 'none'; return; }
      const x = ((v.x + 1) / 2) * window.innerWidth;
      const y = ((-v.y + 1) / 2) * window.innerHeight;
      lbl.style.display = 'block';
      lbl.style.left = x + 'px';
      lbl.style.top  = y + 'px';
    });
  },

  setVisible(v) {
    this.visible = v;
    this.sprites.forEach((spr, i) => {
      if (!v) { spr.visible = false; this.labels[i].style.display = 'none'; }
    });
  },

  // ── NASA Images API ───────────────────────────────────────────
  // Returns { thumb, title, description } or null
  async fetchNASAImage(name, id) {
    const query = this.NASA_QUERY[id] || name;
    try {
      const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const items = data.collection?.items;
      if (!items || !items.length) return null;
      const item = items[0];
      const thumb = item.links?.find(l => l.rel === 'preview')?.href
                 || item.links?.[0]?.href
                 || null;
      const meta = item.data?.[0] || {};
      return {
        thumb,
        title: meta.title || name,
        nasaDesc: meta.description?.slice(0, 220) || null,
      };
    } catch (e) { return null; }
  },

  // Fetch for any named object (planets, moon, etc.)
  async fetchNASAImageByName(name) {
    try {
      const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(name)}&media_type=image`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const items = data.collection?.items;
      if (!items || !items.length) return null;
      const item = items[0];
      const thumb = item.links?.find(l => l.rel === 'preview')?.href
                 || item.links?.[0]?.href
                 || null;
      return thumb;
    } catch (e) { return null; }
  },
};
