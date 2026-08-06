// Three.js sky rendering — stars, Milky Way, planets, Moon, Sun, ground
// Exposes global Sky object

(function () {
  const s = document.createElement('style');
  s.textContent = `
    .sky-label {
      position:absolute; pointer-events:none; z-index:10;
      font-size:11px; font-family:system-ui,sans-serif;
      letter-spacing:.04em; white-space:nowrap;
      color:rgba(180,210,255,.7);
      text-shadow:0 1px 4px rgba(0,0,0,.9);
      transform:translateX(-50%) translateY(10px);
    }
    .sky-label.planet { color:rgba(255,230,140,.95); font-weight:600; font-size:12px; }
    .sky-label.moon   { color:rgba(220,220,255,.95); font-weight:600; font-size:12px; }
    .sky-label.sun    { color:rgba(255,240,140,.95); font-weight:600; font-size:12px; }
    .sky-label.iss    { color:rgba(80,250,123,.95);  font-weight:700; font-size:12px; }
    .sky-label.constellation { color:rgba(80,140,255,.4); font-size:10px; letter-spacing:.08em; }
  `;
  document.head.appendChild(s);
})();

const PLANET_DEFS = [
  { name:'Mercury', body:'Mercury', color:'#b0aba5', glowColor:'rgba(176,171,165,', size:10, symbol:'☿',
    desc:'Closest planet to the Sun. No atmosphere, extreme temperature swings (-180°C to 430°C). Tiny and fast — it completes an orbit in just 88 days.' },
  { name:'Venus',   body:'Venus',   color:'#f5e4a0', glowColor:'rgba(245,228,160,', size:16, symbol:'♀',
    desc:'Brightest object in the night sky after the Moon. Thick CO₂ atmosphere traps heat, making it the hottest planet (465°C). Spins backwards and very slowly.' },
  { name:'Mars',    body:'Mars',    color:'#e05840', glowColor:'rgba(224,88,64,',   size:13, symbol:'♂',
    desc:'The Red Planet. Iron oxide (rust) covers its surface. Home to Olympus Mons (22 km tall) and Valles Marineris (4,000 km long). Thin CO₂ atmosphere.' },
  { name:'Jupiter', body:'Jupiter', color:'#e8c97b', glowColor:'rgba(232,201,123,', size:20, symbol:'♃',
    desc:'Largest planet — 1,300 Earths fit inside it. The Great Red Spot is a storm raging for 400+ years. 95 known moons, including volcanic Io and icy Europa.' },
  { name:'Saturn',  body:'Saturn',  color:'#e8d898', glowColor:'rgba(232,216,152,', size:18, symbol:'♄',
    desc:'Lord of the rings. Its spectacular ring system spans 282,000 km but is only ~10 m thick. So low-density it could float on water. 146 known moons.' },
  { name:'Uranus',  body:'Uranus',  color:'#7de8e0', glowColor:'rgba(125,232,224,', size:12, symbol:'♅',
    desc:'Ice giant tilted 98° — it orbits the Sun on its side. Coldest planetary atmosphere (−224°C). Has faint rings and 28 known moons named after Shakespeare characters.' },
  { name:'Neptune', body:'Neptune', color:'#5b8fff', glowColor:'rgba(91,143,255,',  size:11, symbol:'♆',
    desc:'Farthest planet. Winds top 2,100 km/h, fastest in the solar system. Takes 165 Earth years to orbit the Sun. Its moon Triton orbits backwards.' },
];

const SKY_RADIUS = 490;

// Warm tint sprites lerp toward as they approach the horizon (atmospheric extinction).
const EXTINCTION_TINT = new THREE.Color(1.0, 0.55, 0.35);

// ── Galactic plane stars (Milky Way) ───────────────────────────
// Generated once with a seeded RNG from real galactic coordinates
function generateGalacticStars(count) {
  let seed = 98765;
  const rand = () => {
    seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5;
    return (seed >>> 0) / 0xffffffff;
  };
  // Galactic → equatorial (J2000) constants
  const raNGP  = 192.85948 * Math.PI / 180;
  const decNGP =  27.12825 * Math.PI / 180;
  const lNCP   = 122.93192 * Math.PI / 180;
  const stars  = [];
  for (let i = 0; i < count; i++) {
    const l   = rand() * 2 * Math.PI;
    const bSig = (3 + rand() * 14) * Math.PI / 180;
    const u1  = rand() + 1e-9, u2 = rand();
    const b   = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * bSig;
    // Galactic → equatorial
    const sinDec = Math.sin(decNGP)*Math.sin(b) + Math.cos(decNGP)*Math.cos(b)*Math.cos(lNCP - l);
    const dec    = Math.asin(Math.max(-1, Math.min(1, sinDec)));
    const yRA    = Math.cos(b) * Math.sin(lNCP - l);
    const xRA    = Math.cos(decNGP)*Math.sin(b) - Math.sin(decNGP)*Math.cos(b)*Math.cos(lNCP - l);
    let   ra     = raNGP + Math.atan2(yRA, xRA);
    ra = ((ra % (2*Math.PI)) + 2*Math.PI) % (2*Math.PI);
    // Denser near galactic center (l≈0)
    const distFromCenter = Math.min(l, 2*Math.PI - l) / Math.PI; // 0 near center, 1 near anti-center
    const mag  = 5.8 + rand()*1.8 + distFromCenter * 0.5;
    // Color by galactic region:
    //  center (l≈0): reddened by dust → warm K/M stars
    //  Cygnus arm (l≈80°): rich in OB associations → bluer
    //  Orion/Perseus arms (l≈160–180°): neutral to blue
    let bv;
    const centerProm = 1 - distFromCenter;
    const lDeg = l * 180 / Math.PI;
    if (lDeg < 30 || lDeg > 330) {
      // Galactic center & bulge — dust-reddened, warm colors
      bv = 0.55 + rand() * 1.10;
    } else if (lDeg > 60 && lDeg < 100) {
      // Cygnus OB associations — young blue stars
      bv = rand() * 0.35 - 0.20;
    } else if (lDeg > 140 && lDeg < 200) {
      // Orion arm / anti-center — mixed, slightly blue
      bv = rand() * 0.55 - 0.10;
    } else {
      bv = rand() * 0.75;
    }
    stars.push({ ra: ra * 12 / Math.PI, dec: dec * 180 / Math.PI, mag, bv });
  }
  return stars;
}

// Fast alt/az without astronomy-engine (for bulk Milky Way updates)
function fastAltAz(ra_h, dec_d, lat_d, lst_h) {
  const ha  = (lst_h - ra_h) * 15 * Math.PI / 180;
  const dec = dec_d * Math.PI / 180;
  const lat = lat_d * Math.PI / 180;
  const sinAlt = Math.sin(dec)*Math.sin(lat) + Math.cos(dec)*Math.cos(lat)*Math.cos(ha);
  const alt    = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const cosAlt = Math.cos(alt);
  if (cosAlt < 1e-6) return { alt: alt*180/Math.PI, az: 0 };
  const cosAz = (Math.sin(dec) - Math.sin(alt)*Math.sin(lat)) / (cosAlt*Math.cos(lat));
  let   az    = Math.acos(Math.max(-1, Math.min(1, cosAz)));
  if (Math.sin(ha) > 0) az = 2*Math.PI - az;
  return { alt: alt*180/Math.PI, az: az*180/Math.PI };
}

function computeLST(date, lon_d) {
  const jd   = date.getTime() / 86400000 + 2440587.5;
  const T    = (jd - 2451545.0) / 36525;
  const gmst = (280.46061837 + 360.98564736629*(jd - 2451545.0) + 0.000387933*T*T) % 360;
  return ((gmst + lon_d + 360) % 360) / 15;
}

function smoothstep01(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Atmospheric extinction approximation (airmass ~ 1/sin(alt), k ~ typical clear-sky coefficient).
// Returns a brightness multiplier (1 at zenith, dimmer near horizon) and a 0-1 "warm tint" amount.
const EXTINCTION_K = 0.28;
function extinctionFor(altDeg) {
  const altRad  = Math.max(altDeg, -5) * Math.PI / 180;
  const airmass = 1 / Math.max(Math.sin(altRad), 0.05);
  const extMag  = EXTINCTION_K * (airmass - 1);
  const mul     = Math.pow(10, -0.4 * extMag);
  const tint    = Math.max(0, Math.min(0.55, extMag * 0.15));
  return { mul, tint };
}

// ── Main Sky object ────────────────────────────────────────────
const Sky = {
  scene: null, camera: null, renderer: null, canvas: null, appDiv: null,
  raycaster: new THREE.Raycaster(),

  // Scene objects
  starPoints:   null,
  starMat:      null,
  mwPoints:     null,
  mwStars:      [],
  planetSprites:{},
  planetLabels: {},
  moonSprite:   null, moonLabel: null,
  sunSprite:    null, sunLabel:  null,
  gridLines:    null,

  // Per-star world positions for click detection
  starPositions: [],

  // Camera
  isDragging: false, prevMouse:{x:0,y:0}, prevTouch:null, prevPinchDist:null,
  yaw: Math.PI, pitch: 0.25,

  // Trajectories
  trajectoryGroup: null, showTrajectories: false,

  // Sky dome (real all-sky panorama)
  skyDomeMesh: null,

  // Atmosphere gradient sphere + day/night state
  atmosphereMesh: null, atmosphereMat: null,
  _dayFactor: 0, _twilightFactor: 0,
  _moonPhotoImg: null,

  // Extra star layers
  bgPoints: null, bgStars: [],
  mwGlowGroup: null, diffuseBandGroup: null, dustLaneGroup: null,

  // Toggles
  showLabels: true, showConstellations: true, showISS: true,
  onObjectClick: null,

  // Time accumulator for twinkle
  _time: 0,

  init(canvasEl, appDivEl) {
    this.canvas  = canvasEl;
    this.appDiv  = appDivEl;

    this.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x000000, 1);

    this.scene  = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 1000);
    this.camera.position.set(0,0,0);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    this._buildAtmosphere();
    this._buildSkyDome();
    this._buildGround();
    this._buildGrid();
    this._buildStarField();
    this._buildMilkyWay();
    this._buildDiffuseBand();
    this._buildMilkyWayGlow();
    this._buildDustLanes();
    this._buildBackgroundStarField();
    this._buildPlanetSprites();
    this._buildMoonSprite();
    this._buildSunSprite();
    this._buildTrajectories();
    this._attachControls();

    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });
  },

  // ── Atmosphere gradient sphere (day/twilight/night sky color) ──
  // A non-rotating BackSide sphere behind the sky dome. Local Y ≡ world
  // altitude direction (sphere never rotates), so alt = asin(y/r) works
  // directly in the shader — same trick altAzToVec3/fastAltAz rely on.
  _buildAtmosphere() {
    const geo = new THREE.SphereGeometry(SKY_RADIUS - 3, 32, 20);
    this.atmosphereMat = new THREE.ShaderMaterial({
      uniforms: {
        uZenithColor:  { value: new THREE.Color(0x010106) },
        uHorizonColor: { value: new THREE.Color(0x04070f) },
      },
      vertexShader: `
        varying float vAlt;
        void main() {
          vAlt = position.y / ${(SKY_RADIUS - 3).toFixed(1)};
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        varying float vAlt;
        void main() {
          float horizonWeight = pow(clamp(1.0 - abs(vAlt), 0.0, 1.0), 1.5);
          gl_FragColor = vec4(mix(uZenithColor, uHorizonColor, horizonWeight), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.atmosphereMesh = new THREE.Mesh(geo, this.atmosphereMat);
    this.atmosphereMesh.renderOrder = -20;
    this.scene.add(this.atmosphereMesh);
  },

  // ── Real all-sky panorama dome ────────────────────────────────
  // Loads an equirectangular all-sky image from data/allsky.jpg and maps it
  // onto a sphere. updateSkyDome() rotates the sphere each frame to keep the
  // panorama aligned with the real sidereal sky.
  //
  // To get a free all-sky image, download one of:
  //   • Mellinger All-Sky Panorama (CC-BY) — search "Mellinger milky way panorama"
  //   • ESO Milky Way Panorama eso0932a (CC-BY 4.0) — eso.org image archive
  //   • NASA/IPAC 2MASS All-Sky Survey — IRSA image server
  // Save the compressed equirectangular JPEG as  data/allsky.jpg
  _buildSkyDome() {
    const geo = new THREE.SphereGeometry(SKY_RADIUS - 1, 64, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x000000,   // black fallback when no texture is loaded
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,  // opacity is faded toward 0 as the sky brightens (see updateAtmosphere)
    });
    this.skyDomeMesh = new THREE.Mesh(geo, mat);
    this.skyDomeMesh.renderOrder = -10;
    this.scene.add(this.skyDomeMesh);

    const loader = new THREE.TextureLoader();
    loader.load(
      'data/allsky.jpg',
      tex => { mat.map = tex; mat.needsUpdate = true; },
      undefined,
      () => this._fetchNASASkyBackground(mat)  // auto-fetch from NASA if no local file
    );
  },

  // When data/allsky.jpg is absent, automatically fetch a Milky Way image
  // from the NASA Images Library and apply it to the sky dome.
  async _fetchNASASkyBackground(mat) {
    const queries = [
      'milky way night sky panorama stars',
      'milky way galaxy dark sky wide angle',
    ];
    for (const q of queries) {
      try {
        const res = await fetch(
          `https://images-api.nasa.gov/search?q=${encodeURIComponent(q)}&media_type=image`
        );
        if (!res.ok) continue;
        const data = await res.json();
        const items = data.collection?.items;
        if (!items?.length) continue;

        for (const item of items.slice(0, 8)) {
          const nasaId = item.data?.[0]?.nasa_id;
          if (!nasaId) continue;
          try {
            // Fetch the asset manifest to get larger image sizes
            const assetRes = await fetch(
              `https://images-api.nasa.gov/asset/${encodeURIComponent(nasaId)}`
            );
            if (!assetRes.ok) continue;
            const assetData = await assetRes.json();
            const assets = assetData.collection?.items || [];
            // Prefer large JPEG for decent resolution without huge file size
            const imgUrl = ['~large.jpg', '~medium.jpg', '~thumb.jpg']
              .map(s => assets.find(a => a.href?.endsWith(s))?.href)
              .find(Boolean) || assets[0]?.href;
            if (!imgUrl) continue;

            const tex = await new Promise(resolve => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => {
                const t = new THREE.Texture(img);
                t.minFilter    = THREE.LinearFilter;
                t.generateMipmaps = false;
                t.needsUpdate  = true;
                resolve(t);
              };
              img.onerror = () => resolve(null);
              img.src = imgUrl;
            });

            if (tex) {
              mat.map = tex;
              mat.needsUpdate = true;
              return;
            }
          } catch (_) { continue; }
        }
      } catch (_) { continue; }
    }
  },

  updateSkyDome(date) {
    if (!this.skyDomeMesh) return;
    const lst    = computeLST(date, Astro.lon);
    const latRad = Astro.lat * Math.PI / 180;
    const lstRad = lst * (Math.PI / 12);

    // Rotate equatorial-frame sphere into local horizontal frame:
    //   x = latRad - π/2  → tilts NCP to altitude = lat (above north horizon)
    //   y = lstRad        → rotates with Earth's sidereal motion
    // If the panorama appears mirrored or offset, adjust sign of lstRad or
    // add/subtract Math.PI until the galactic center matches the MW glow position.
    this.skyDomeMesh.rotation.order = 'YXZ';
    this.skyDomeMesh.rotation.x = latRad - Math.PI / 2;
    this.skyDomeMesh.rotation.y = lstRad;
  },

  // ── Ground plane (grass) ──────────────────────────────────────
  _buildGround() {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const ctx = c.getContext('2d');

    // Base dark grass color
    ctx.fillStyle = '#0b1c09';
    ctx.fillRect(0, 0, 1024, 1024);

    // Seeded RNG for deterministic grass texture
    let seed = 98765;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Grass color patches (dark greens and earth tones)
    const patches = [
      'rgba(10,30,8,0.55)', 'rgba(14,38,10,0.45)', 'rgba(8,22,6,0.65)',
      'rgba(18,45,13,0.35)', 'rgba(5,16,4,0.70)', 'rgba(22,55,16,0.20)',
      'rgba(6,18,5,0.60)',  'rgba(12,32,9,0.50)',
    ];
    for (let i = 0; i < 4000; i++) {
      const x = rng() * 1024, y = rng() * 1024;
      const w = rng() * 22 + 6, h = rng() * 10 + 3;
      ctx.fillStyle = patches[Math.floor(rng() * patches.length)];
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine grass blades as thin strokes
    for (let i = 0; i < 7000; i++) {
      const x = rng() * 1024, y = rng() * 1024;
      const len = rng() * 18 + 4;
      const lean = (rng() - 0.5) * 14;
      const r = Math.floor(10 + rng() * 18);
      const g2 = Math.floor(30 + rng() * 32);
      const b = Math.floor(7 + rng() * 14);
      ctx.strokeStyle = `rgba(${r},${g2},${b},${0.28 + rng() * 0.45})`;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lean, y - len);
      ctx.stroke();
    }

    // Subtle earth/mud patches
    for (let i = 0; i < 800; i++) {
      const x = rng() * 1024, y = rng() * 1024;
      const w = rng() * 30 + 8, h = rng() * 12 + 4;
      ctx.fillStyle = `rgba(${Math.floor(18+rng()*12)},${Math.floor(14+rng()*10)},${Math.floor(7+rng()*6)},${0.12+rng()*0.18})`;
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Radial vignette: very dark at edges (horizon), slightly lighter center
    const grd = ctx.createRadialGradient(512, 512, 60, 512, 512, 512);
    grd.addColorStop(0,   'rgba(5,10,4,0.10)');
    grd.addColorStop(0.55,'rgba(3,7,2,0.25)');
    grd.addColorStop(1,   'rgba(1,3,1,0.82)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 1024, 1024);

    const mat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      depthWrite: false,
    });
    const geo  = new THREE.CircleGeometry(SKY_RADIUS - 2, 128);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -1.5;
    this.scene.add(mesh);

    // Faint green-tinted atmospheric glow at the horizon
    const glowGeo = new THREE.RingGeometry(SKY_RADIUS - 55, SKY_RADIUS - 2, 128);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x051a03, transparent: true, opacity: 0.40,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.5;
    this.scene.add(glow);
  },

  // ── Alt/Az grid ───────────────────────────────────────────────
  _buildGrid() {
    const mat = new THREE.LineBasicMaterial({
      color: 0x1a3a6e, transparent: true, opacity: 0.25, depthWrite: false
    });
    const lines = [];
    for (let alt = 0; alt <= 90; alt += 30) {
      const pts = [];
      for (let az = 0; az <= 360; az += 2)
        pts.push(Astro.altAzToVec3(alt, az, SKY_RADIUS - 3));
      lines.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
    for (let az = 0; az < 360; az += 30) {
      const pts = [];
      for (let alt = 0; alt <= 90; alt += 2)
        pts.push(Astro.altAzToVec3(alt, az, SKY_RADIUS - 3));
      lines.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
    this.gridLines = new THREE.Group();
    lines.forEach(l => this.gridLines.add(l));
    this.gridLines.visible = false;
    this.scene.add(this.gridLines);
  },
  setGridVisible(v) { if (this.gridLines) this.gridLines.visible = v; },

  // ── Named star field ──────────────────────────────────────────
  _buildStarField() {
    const N = STAR_DATA.length;
    const positions = new Float32Array(N * 3);
    const colors    = new Float32Array(N * 3);
    const sizes     = new Float32Array(N);
    const ids       = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      positions[i*3]=0; positions[i*3+1]=0; positions[i*3+2]=0;
      const [,,mag,bv] = STAR_DATA[i];
      const rgb = Astro.bvToRGB(bv);
      colors[i*3]=rgb[0]; colors[i*3+1]=rgb[1]; colors[i*3+2]=rgb[2];
      // Brighter stars: larger. Named bright stars are more visible
      sizes[i] = Math.max(2.5, Math.min(11.0, (6.5 - mag) * 1.45));
      ids[i] = i;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',  new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('starColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('starSize',  new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('starId',    new THREE.BufferAttribute(ids, 1));

    this.starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uDayFactor: { value: 0 } },
      vertexShader: `
        attribute float starSize;
        attribute vec3  starColor;
        attribute float starId;
        uniform   float uTime;
        uniform   float uDayFactor;
        varying   vec3  vColor;
        varying   float vAlpha;
        void main() {
          // Atmospheric extinction: dim + redden stars low near the horizon.
          float alt      = asin(clamp(position.y / ${SKY_RADIUS.toFixed(1)}, -1.0, 1.0));
          float airmass  = 1.0 / max(sin(alt), 0.05);
          float extMag   = 0.28 * (airmass - 1.0);
          float extMul   = pow(10.0, -0.4 * extMag);
          float tintAmt  = clamp(extMag * 0.15, 0.0, 0.55);
          vColor = mix(starColor, vec3(1.0, 0.55, 0.35), tintAmt);

          // Subtle twinkle — each star has its own phase
          float t = uTime * 0.8 + starId * 2.39996;
          float twinkle = 1.0 + 0.10*sin(t) + 0.06*sin(t*1.7 + 1.3);
          vAlpha = twinkle * extMul * (1.0 - uDayFactor);
          gl_PointSize = starSize * max(0.7, twinkle);
          gl_Position  = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3  vColor;
        varying float vAlpha;
        void main() {
          vec2  pc   = gl_PointCoord - 0.5;
          float d    = length(pc) * 2.0;
          if (d > 1.0) discard;
          float core = 1.0 - smoothstep(0.0, 0.20, d);
          float halo = 1.0 - smoothstep(0.0, 1.0,  d);
          float a    = core * 1.0 + halo * 0.75;
          gl_FragColor = vec4(vColor + core*0.25, a * vAlpha);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });

    this.starPoints = new THREE.Points(geo, this.starMat);
    this.scene.add(this.starPoints);
    this.starPositions = new Array(N).fill(null);
  },

  updateStars(date) {
    if (!this.starPoints) return;
    const pos = this.starPoints.geometry.attributes.position;
    for (let i = 0; i < STAR_DATA.length; i++) {
      const [ra, dec] = STAR_DATA[i];
      const r = Astro.getStarAltAz(ra, dec, date);
      if (!r) continue;
      const v = Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS);
      pos.setXYZ(i, v.x, v.y, v.z);
      this.starPositions[i] = v.clone();
    }
    pos.needsUpdate = true;
  },

  // ── Milky Way ─────────────────────────────────────────────────
  _buildMilkyWay() {
    this.mwStars = generateGalacticStars(60000);
    const N = this.mwStars.length;
    const positions = new Float32Array(N * 3);
    const colors    = new Float32Array(N * 3);
    const sizes     = new Float32Array(N);

    this.mwStars.forEach((s, i) => {
      positions[i*3]=0; positions[i*3+1]=0; positions[i*3+2]=0;
      const rgb = Astro.bvToRGB(s.bv);
      const brightness = Math.max(0.80, (8.5 - s.mag) * 0.62);
      colors[i*3]=rgb[0]*brightness; colors[i*3+1]=rgb[1]*brightness; colors[i*3+2]=rgb[2]*brightness;
      sizes[i] = Math.max(1.9, (8.5 - s.mag) * 1.00);
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',  new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('starColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('starSize',  new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: { uDayFactor: { value: 0 } },
      vertexShader: `
        attribute float starSize;
        attribute vec3  starColor;
        uniform   float uDayFactor;
        varying vec3  vColor;
        varying float vVis;
        void main() {
          vColor = starColor;
          float alt     = asin(clamp(position.y / ${SKY_RADIUS.toFixed(1)}, -1.0, 1.0));
          float airmass = 1.0 / max(sin(alt), 0.05);
          float extMul  = pow(10.0, -0.4 * 0.28 * (airmass - 1.0));
          vVis = extMul * (1.0 - uDayFactor);
          gl_PointSize = starSize;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: `
        varying vec3  vColor;
        varying float vVis;
        void main() {
          vec2  pc = gl_PointCoord - 0.5;
          float d  = length(pc)*2.0;
          if (d > 1.0) discard;
          float a = (1.0 - smoothstep(0.0, 0.78, d)) * 1.0;
          gl_FragColor = vec4(vColor, a * vVis);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });

    this.mwPoints = new THREE.Points(geo, mat);
    this.scene.add(this.mwPoints);
  },

  updateMilkyWay(date) {
    this.updateSkyDome(date);
    if (!this.mwPoints || !this.mwStars.length) return;
    this.mwPoints.material.uniforms.uDayFactor.value = this._dayFactor;
    const lst = computeLST(date, Astro.lon);
    const pos = this.mwPoints.geometry.attributes.position;
    for (let i = 0; i < this.mwStars.length; i++) {
      const s = this.mwStars[i];
      const r = fastAltAz(s.ra, s.dec, Astro.lat, lst);
      const v = Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 5);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    this.updateMilkyWayGlow(date);
    this.updateDiffuseBand(date);
    this.updateDustLanes(date);
    this.updateBackgroundStars(date);
  },

  // ── Planet sprites ────────────────────────────────────────────
  _createGlowTexture(color, glowColor, size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const cx = size / 2;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(cx,cx,0,cx,cx,cx);
    g.addColorStop(0,    color);
    g.addColorStop(0.30, glowColor + '0.7)');
    g.addColorStop(0.65, glowColor + '0.25)');
    g.addColorStop(1,    glowColor + '0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  },

  _buildPlanetSprites() {
    PLANET_DEFS.forEach(p => {
      const mat  = new THREE.SpriteMaterial({
        map: this._createGlowTexture(p.color, p.glowColor, 96),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const spr  = new THREE.Sprite(mat);
      spr.scale.set(p.size, p.size, 1);
      spr.userData = { type:'planet', ...p, baseOp: 1 };
      spr.visible  = false;
      this.scene.add(spr);
      this.planetSprites[p.name] = spr;

      const lbl = document.createElement('div');
      lbl.className = 'sky-label planet';
      lbl.textContent = p.name;
      this.appDiv.appendChild(lbl);
      this.planetLabels[p.name] = lbl;
    });
    setTimeout(() => this._loadPlanetImages(), 2000);
  },

  async _loadPlanetImages() {
    const queries = {
      Mercury: 'Mercury planet surface Messenger',
      Venus:   'Venus planet atmosphere clouds',
      Mars:    'Mars planet surface red NASA',
      Jupiter: 'Jupiter Great Red Spot Cassini',
      Saturn:  'Saturn planet rings Cassini',
      Uranus:  'Uranus planet Voyager',
      Neptune: 'Neptune planet Voyager 2',
    };
    for (const [name, q] of Object.entries(queries)) {
      const spr = this.planetSprites[name];
      if (!spr) continue;
      try {
        const thumb = await DSO.fetchNASAImageByName(q);
        if (thumb) await this._applyPlanetTexture(spr, thumb);
        await new Promise(r => setTimeout(r, 350));
      } catch (_) {}
    }
  },

  async _applyPlanetTexture(spr, imgUrl) {
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const sz = 256, cv = document.createElement('canvas');
        cv.width = cv.height = sz;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, sz, sz);
        const scale = Math.min(sz / img.width, sz / img.height) * 0.92;
        const dw = img.width * scale, dh = img.height * scale;
        ctx.drawImage(img, (sz - dw) / 2, (sz - dh) / 2, dw, dh);
        const vig = ctx.createRadialGradient(sz/2, sz/2, sz*0.30, sz/2, sz/2, sz*0.60);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.90)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, sz, sz);
        if (spr.material.map) spr.material.map.dispose();
        spr.material.map      = new THREE.CanvasTexture(cv);
        spr.material.blending = THREE.AdditiveBlending;
        spr.userData.baseOp   = 0.95;
        spr.material.opacity  = 0.95 * extinctionFor(spr.userData.alt ?? 90).mul;
        spr.material.map.needsUpdate = true;
        spr.material.needsUpdate     = true;
        if (!spr.userData.realImageLoaded) {
          spr.scale.multiplyScalar(1.5);
          spr.userData.realImageLoaded = true;
        }
        resolve();
      };
      img.onerror = () => resolve();
      img.src = imgUrl;
    });
  },

  updatePlanets(date) {
    PLANET_DEFS.forEach(p => {
      const r   = Astro.getBodyAltAz(p.body, date);
      const spr = this.planetSprites[p.name];
      const lbl = this.planetLabels[p.name];
      if (!r) { spr.visible = false; lbl.style.display = 'none'; return; }
      const v = Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 5);
      spr.position.copy(v);
      spr.userData.alt = r.alt;
      spr.userData.az  = r.az;
      const above = r.alt > -0.5;
      spr.visible = above;
      const ext = extinctionFor(r.alt);
      spr.material.opacity = (spr.userData.baseOp ?? 1) * ext.mul;
      spr.material.color.setRGB(1, 1, 1).lerp(EXTINCTION_TINT, ext.tint);
      this._updateLabel(lbl, v, above && this.showLabels);
    });
  },

  // ── Moon ──────────────────────────────────────────────────────
  _buildMoonSprite() {
    const mat = new THREE.SpriteMaterial({
      map: this._createMoonTex(0, 0), transparent: true, depthWrite: false
    });
    this.moonSprite = new THREE.Sprite(mat);
    this.moonSprite.scale.set(24, 24, 1);
    this.moonSprite.userData = { type:'moon', name:'Moon', baseOp: 1 };
    this.moonSprite.visible  = false;
    this.scene.add(this.moonSprite);

    this.moonLabel = document.createElement('div');
    this.moonLabel.className = 'sky-label moon';
    this.moonLabel.textContent = 'Moon';
    this.appDiv.appendChild(this.moonLabel);

    setTimeout(() => this._loadMoonTexture(), 1500);
  },

  // Real lunar photo, fetched once and reused as the base disc for every
  // phase redraw (only the terminator shadow changes per update).
  async _loadMoonTexture() {
    try {
      const thumb = await DSO.fetchNASAImageByName('full moon lunar surface NASA');
      if (!thumb) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this._moonPhotoImg = img;
        // Redraw immediately with the last-known phase/illumination instead
        // of waiting for the next 30s updateMoon() cycle.
        const phase = this.moonSprite.userData.phase ?? 0;
        const illum = this.moonSprite.userData.illum ?? 0;
        this.moonSprite.material.map = this._createMoonTex(phase, illum);
        this.moonSprite.material.map.needsUpdate = true;
      };
      img.src = thumb;
    } catch (_) { /* silent — keep flat-disc fallback */ }
  },

  // illumFrac (0-1) drives faint earthshine on the dark limb — strongest
  // near new moon, fading to fully dark shadow by roughly quarter phase.
  _createMoonTex(phase, illumFrac) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const cx = 64, r = 50;

    // Outer glow
    const g = ctx.createRadialGradient(cx,cx,30,cx,cx,64);
    g.addColorStop(0,'rgba(220,220,255,.08)');
    g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0,0,128,128);

    // Moon disc — real lunar photo when loaded, flat fallback otherwise
    ctx.save();
    ctx.beginPath(); ctx.arc(cx,cx,r,0,Math.PI*2); ctx.clip();
    if (this._moonPhotoImg) {
      const img = this._moonPhotoImg;
      const scale = Math.max((r*2) / img.width, (r*2) / img.height);
      const dw = img.width * scale, dh = img.height * scale;
      ctx.drawImage(img, cx - dw/2, cx - dh/2, dw, dh);
    } else {
      ctx.beginPath(); ctx.arc(cx,cx,r,0,Math.PI*2);
      ctx.fillStyle = '#d8d8ea'; ctx.fill();
    }
    ctx.restore();

    // Phase shadow, with faint earthshine on the dark limb during crescent phases
    const illum       = illumFrac ?? 0;
    const shadowAlpha = 0.55 + 0.35 * smoothstep01(0, 0.35, illum);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx,cx,r,0,Math.PI*2); ctx.clip();
    ctx.fillStyle = `rgba(45,55,80,${shadowAlpha.toFixed(3)})`;
    const p = phase * Math.PI / 180;
    if (phase < 180) {
      ctx.beginPath();
      ctx.moveTo(cx, cx-r);
      ctx.arc(cx,cx,r,Math.PI*1.5,Math.PI/2,false);
      const xOff = r * Math.cos(p);
      ctx.bezierCurveTo(cx-xOff,cx+r*0.5,cx-xOff,cx-r*0.5,cx,cx-r);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx, cx-r);
      ctx.arc(cx,cx,r,Math.PI*1.5,Math.PI/2,true);
      const xOff = r * Math.cos(p - Math.PI);
      ctx.bezierCurveTo(cx+xOff,cx+r*0.5,cx+xOff,cx-r*0.5,cx,cx-r);
      ctx.fill();
    }
    ctx.restore();
    return new THREE.CanvasTexture(c);
  },

  updateMoon(date) {
    const r = Astro.getBodyAltAz('Moon', date);
    if (!r) { this.moonSprite.visible = false; return; }
    const v = Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 8);
    this.moonSprite.position.copy(v);
    this.moonSprite.userData.alt = r.alt;
    this.moonSprite.userData.az  = r.az;
    const above = r.alt > -0.5;
    this.moonSprite.visible = above;

    const ext = extinctionFor(r.alt);
    this.moonSprite.material.opacity = (this.moonSprite.userData.baseOp ?? 1) * ext.mul;
    this.moonSprite.material.color.setRGB(1, 1, 1).lerp(EXTINCTION_TINT, ext.tint);

    // Distance-accurate angular size (perigee/apogee variation, ~±7% of mean).
    const MEAN_MOON_DIST_AU = 384400 / 149597870.7;
    let scaleMul = 1;
    try {
      const geoDistAU = Astronomy.Illumination('Moon', date).geo_dist;
      scaleMul = Math.max(0.9, Math.min(1.1, MEAN_MOON_DIST_AU / geoDistAU));
    } catch (_) { /* keep scaleMul = 1 */ }
    this.moonSprite.scale.set(24 * scaleMul, 24 * scaleMul, 1);

    const phase = Astro.getMoonPhase(date);
    const illum = Astro.getMoonIllumination(date);
    this.moonSprite.material.map = this._createMoonTex(phase, illum);
    this.moonSprite.material.map.needsUpdate = true;
    this.moonSprite.userData.phase = phase;
    this.moonSprite.userData.illum = illum;
    this._updateLabel(this.moonLabel, v, above && this.showLabels);
  },

  // ── Sun ───────────────────────────────────────────────────────
  _buildSunSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,   'rgba(255,255,220,1)');
    g.addColorStop(0.12,'rgba(255,240,160,.95)');
    g.addColorStop(0.35,'rgba(255,200,60,.55)');
    g.addColorStop(0.7, 'rgba(255,140,0,.2)');
    g.addColorStop(1,   'rgba(255,100,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0,0,128,128);
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.sunSprite.scale.set(36, 36, 1);
    this.sunSprite.userData = { type:'sun', name:'Sun' };
    this.sunSprite.visible  = false;
    this.scene.add(this.sunSprite);

    this.sunLabel = document.createElement('div');
    this.sunLabel.className = 'sky-label sun';
    this.sunLabel.textContent = '☀ Sun';
    this.appDiv.appendChild(this.sunLabel);
  },

  updateSun(date) {
    const r = Astro.getBodyAltAz('Sun', date);
    if (!r) { this.sunSprite.visible = false; return; }
    const v = Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 10);
    this.sunSprite.position.copy(v);
    this.sunSprite.userData.alt = r.alt;
    this.sunSprite.userData.az  = r.az;
    const above = r.alt > -0.5;
    this.sunSprite.visible = above;
    this._updateLabel(this.sunLabel, v, above && this.showLabels);
  },

  // ── Atmosphere / day-night state ────────────────────────────────
  // Drives sky gradient color, sky-dome fade, star/DSO/constellation
  // fade, and the CSS horizon-glow/ground overlays from Sun altitude.
  updateAtmosphere(date) {
    const sunAlt = this.sunSprite?.userData?.alt ?? -90;

    const dayFactor = smoothstep01(-8, 2, sunAlt);
    let twilightFactor;
    if (sunAlt <= -14 || sunAlt >= 6) twilightFactor = 0;
    else if (sunAlt <= -4)            twilightFactor = (sunAlt + 14) / 10;
    else                              twilightFactor = 1 - (sunAlt + 4) / 10;
    twilightFactor = Math.max(0, Math.min(1, twilightFactor));

    this._dayFactor      = dayFactor;
    this._twilightFactor = twilightFactor;

    const nightZenith = new THREE.Color(0x010106), nightHorizon = new THREE.Color(0x04070f);
    const twiZenith   = new THREE.Color(0x0a1233), twiHorizon   = new THREE.Color(0xff9a4d);
    const dayZenith   = new THREE.Color(0x4a90e2), dayHorizon   = new THREE.Color(0xbcd8f5);

    const zenith  = nightZenith.clone().lerp(twiZenith,  twilightFactor).lerp(dayZenith,  dayFactor);
    const horizon = nightHorizon.clone().lerp(twiHorizon, twilightFactor).lerp(dayHorizon, dayFactor);

    if (this.atmosphereMat) {
      this.atmosphereMat.uniforms.uZenithColor.value.copy(zenith);
      this.atmosphereMat.uniforms.uHorizonColor.value.copy(horizon);
    }
    if (this.skyDomeMesh) this.skyDomeMesh.material.opacity = 1 - dayFactor * 0.97;
    if (this.starMat) this.starMat.uniforms.uDayFactor.value = dayFactor;

    DSO.setDayFactor(dayFactor);
    Constellations.setDayFactor(dayFactor);

    this._updateHorizonCSS(dayFactor, twilightFactor);
  },

  _updateHorizonCSS(dayFactor, twilightFactor) {
    const glowEl = document.getElementById('horizon-glow');
    if (glowEl) {
      const warm = `rgba(255,140,60,${(0.55 * twilightFactor).toFixed(3)})`;
      const day  = `rgba(188,216,245,${(0.45 * dayFactor).toFixed(3)})`;
      const night = `rgba(10,14,22,${(0.55 * (1 - dayFactor) * (1 - twilightFactor)).toFixed(3)})`;
      glowEl.style.background = `linear-gradient(to top,
        ${warm} 0%, ${day} 10%, ${night} 22%, transparent 60%)`;
    }
    const groundEl = document.getElementById('ground-mask');
    if (groundEl) {
      // height is otherwise unset (0) in the CSS — give it a visible strip so the tint shows
      groundEl.style.height = '15%';
      const groundColor = new THREE.Color(0x020810).lerp(new THREE.Color(0x1c3a12), dayFactor);
      groundEl.style.background =
        `linear-gradient(to top, #${groundColor.getHexString()} 70%, transparent 100%)`;
    }
  },

  // ── Label helpers ─────────────────────────────────────────────
  _updateLabel(el, worldPos, show) {
    if (!show) { el.style.display = 'none'; return; }
    const v = worldPos.clone().project(this.camera);
    if (v.z > 1) { el.style.display = 'none'; return; }
    const x = ((v.x + 1) / 2) * window.innerWidth;
    const y = ((-v.y + 1) / 2) * window.innerHeight;
    el.style.display = 'block';
    el.style.left = x + 'px';
    el.style.top  = y + 'px';
  },

  updateAllLabels() {
    PLANET_DEFS.forEach(p => {
      const spr = this.planetSprites[p.name];
      const lbl = this.planetLabels[p.name];
      this._updateLabel(lbl, spr.position, spr.visible && this.showLabels);
    });
    if (this.moonSprite.visible) this._updateLabel(this.moonLabel, this.moonSprite.position, this.showLabels);
    else this.moonLabel.style.display = 'none';
    if (this.sunSprite.visible) this._updateLabel(this.sunLabel, this.sunSprite.position, this.showLabels);
    else this.sunLabel.style.display = 'none';
  },

  // ── Camera controls ───────────────────────────────────────────
  _attachControls() {
    const el = this.canvas;
    el.addEventListener('mousedown', e => {
      this.isDragging = true;
      this.prevMouse = { x: e.clientX, y: e.clientY };
      el.style.cursor = 'grabbing';
    });
    window.addEventListener('mouseup', () => { this.isDragging = false; el.style.cursor = 'grab'; });
    window.addEventListener('mousemove', e => {
      if (!this.isDragging) return;
      const dx = (e.clientX - this.prevMouse.x) * 0.004;
      const dy = (e.clientY - this.prevMouse.y) * 0.004;
      this.prevMouse = { x: e.clientX, y: e.clientY };
      this.yaw  -= dx;
      this.pitch = Math.max(-Math.PI/2+0.01, Math.min(Math.PI/2-0.01, this.pitch - dy));
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    });
    el.addEventListener('wheel', e => {
      e.preventDefault();
      // Scroll down = zoom in (natural direction)
      this.camera.fov = Math.max(20, Math.min(90, this.camera.fov - e.deltaY * 0.04));
      this.camera.updateProjectionMatrix();
    }, { passive: false });
    el.addEventListener('touchstart', e => {
      if (e.touches.length === 2) {
        this.prevPinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        this.prevTouch = null;
      } else {
        this.prevTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        this.prevPinchDist = null;
      }
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      e.preventDefault();
      if (e.touches.length === 2) {
        // Pinch-to-zoom
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (this.prevPinchDist !== null) {
          const delta = this.prevPinchDist - d;
          this.camera.fov = Math.max(20, Math.min(90, this.camera.fov + delta * 0.08));
          this.camera.updateProjectionMatrix();
        }
        this.prevPinchDist = d;
        this.prevTouch = null;
        return;
      }
      this.prevPinchDist = null;
      if (!this.prevTouch) return;
      const dx = (e.touches[0].clientX - this.prevTouch.x) * 0.004;
      const dy = (e.touches[0].clientY - this.prevTouch.y) * 0.004;
      this.prevTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this.yaw  -= dx;
      this.pitch = Math.max(-Math.PI/2+0.01, Math.min(Math.PI/2-0.01, this.pitch - dy));
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }, { passive: false });
    el.addEventListener('touchend', () => { this.prevTouch = null; this.prevPinchDist = null; });
    el.addEventListener('click', e => this._handleClick(e));
  },

  // ── Smooth camera focus ───────────────────────────────────────
  _animateCameraTo(targetYaw, targetPitch) {
    const startPitch = this.pitch, startYaw = this.yaw;
    let dyaw = targetYaw - startYaw;
    while (dyaw >  Math.PI) dyaw -= 2 * Math.PI;
    while (dyaw < -Math.PI) dyaw += 2 * Math.PI;
    const dpit = targetPitch - startPitch;
    const dur = 1000, t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / dur);
      const e = t < 0.5 ? 2*t*t : -1 + (4 - 2*t)*t;
      this.pitch = startPitch + dpit * e;
      this.yaw   = startYaw   + dyaw * e;
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },

  // Pan directly to a world-space position — no alt/az math, works from the actual rendered coords.
  // Camera look direction with YXZ order, rotation.y=yaw, rotation.x=pitch:
  //   (-sin(yaw)*cos(pitch), sin(pitch), -cos(yaw)*cos(pitch))
  // Inverse: pitch = asin(ny),  yaw = atan2(-nx, -nz)
  focusOnPosition(worldPos) {
    const len = worldPos.length();
    if (len < 0.001) return;
    const nx = worldPos.x / len, ny = worldPos.y / len, nz = worldPos.z / len;
    const tp = Math.max(-Math.PI/2+0.02, Math.min(Math.PI/2-0.02, Math.asin(Math.max(-1, Math.min(1, ny)))));
    const ty = Math.atan2(-nx, -nz);
    this._animateCameraTo(ty, tp);
  },

  // Look up the object's live sprite position and pan to it.
  focusOnObject(name) {
    let spr = null;
    if      (name === 'Moon')   spr = this.moonSprite;
    else if (name === 'Sun')    spr = this.sunSprite;
    else if (this.planetSprites[name]) spr = this.planetSprites[name];
    else if (name === 'ISS'    && typeof ISS !== 'undefined') spr = ISS.sprite;
    else if (name === 'Hubble' && typeof ISS !== 'undefined') spr = ISS.hubbleSprite;
    else if (name === 'JWST'   && typeof ISS !== 'undefined') spr = ISS.jwstSprite;
    if (!spr) return;
    // Always pan, even if below the horizon — user asked to look at where it is
    this.focusOnPosition(spr.position);
  },

  // Kept for DSOs and other callers that only have alt/az coords.
  focusOnAltAz(alt, az) {
    this.focusOnPosition(Astro.altAzToVec3(alt, az, 1));
  },

  _handleClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(mouse, this.camera);

    const all = [this.moonSprite, this.sunSprite, ...Object.values(this.planetSprites)];
    if (typeof ISS !== 'undefined') {
      if (ISS.sprite)      all.push(ISS.sprite);
      if (ISS.hubbleSprite) all.push(ISS.hubbleSprite);
      if (ISS.jwstSprite)   all.push(ISS.jwstSprite);
    }
    if (typeof DSO !== 'undefined') all.push(...DSO.sprites.filter(s => s.visible));
    const hits = this.raycaster.intersectObjects(all.filter(s => s && s.visible));
    if (hits.length > 0) {
      if (this.onObjectClick) this.onObjectClick(hits[0].object.userData);
      return;
    }

    const ray = this.raycaster.ray;
    const threshold = (this.camera.fov / 180 * Math.PI) * 0.015;
    let bestStar = null, bestAngle = threshold;
    for (let i = 0; i < this.starPositions.length; i++) {
      const sp = this.starPositions[i];
      if (!sp) continue;
      const angle = ray.direction.angleTo(sp.clone().normalize());
      if (angle < bestAngle) { bestAngle = angle; bestStar = i; }
    }
    if (bestStar !== null) {
      const [ra, dec, mag, bv, name] = STAR_DATA[bestStar];
      const altAz = Astro.getStarAltAz(ra, dec, new Date());
      if (this.onObjectClick) this.onObjectClick({
        type:'star', name: name || `Star #${bestStar}`, ra, dec, mag, bv,
        alt: altAz?.alt, az: altAz?.az
      });
      return;
    }
    if (this.onObjectClick) this.onObjectClick(null);
  },

  // ── Render ────────────────────────────────────────────────────
  render() {
    this._time += 0.016;
    if (this.starMat) this.starMat.uniforms.uTime.value = this._time;
    this.renderer.render(this.scene, this.camera);
  },

  getCameraAzimuth() {
    let az = (-this.yaw) * 180 / Math.PI;
    return ((az % 360) + 360) % 360;
  },

  // ── Orbital trajectory paths ───────────────────────────────────
  _buildTrajectories() {
    this.trajectoryGroup = new THREE.Group();
    this.trajectoryGroup.visible = false;
    this.scene.add(this.trajectoryGroup);
  },

  updateTrajectories(date) {
    if (!this.trajectoryGroup) return;
    while (this.trajectoryGroup.children.length) {
      const c = this.trajectoryGroup.children[0];
      if (c.geometry) c.geometry.dispose();
      this.trajectoryGroup.remove(c);
    }
    if (!this.showTrajectories) return;

    const bodies = [
      { name:'Sun',     color:0xffdd44, opacity:0.55 },
      { name:'Moon',    color:0xaaaaee, opacity:0.55 },
      { name:'Mercury', color:0xb0aba5, opacity:0.40 },
      { name:'Venus',   color:0xf5e4a0, opacity:0.45 },
      { name:'Mars',    color:0xe05840, opacity:0.45 },
      { name:'Jupiter', color:0xe8c97b, opacity:0.38 },
      { name:'Saturn',  color:0xe8d898, opacity:0.38 },
    ];

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const currentMs = date.getTime();

    bodies.forEach(({ name, color, opacity }) => {
      const past = [], future = [];
      for (let h = 0; h <= 24; h++) {
        const t = new Date(startOfDay.getTime() + h * 3600000);
        const r = Astro.getBodyAltAz(name, t);
        if (!r || r.alt < 0) continue;
        const v = Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 15);
        if (t.getTime() <= currentMs) past.push(v);
        else future.push(v);
      }
      const addLine = (pts, op) => {
        if (pts.length < 2) return;
        this.trajectoryGroup.add(new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color, transparent:true, opacity:op,
            blending:THREE.AdditiveBlending, depthWrite:false })
        ));
      };
      addLine(past,   opacity * 0.35);
      addLine(future, opacity);
    });
  },

  setTrajectoriesVisible(v) {
    this.showTrajectories = v;
    if (this.trajectoryGroup) this.trajectoryGroup.visible = v;
    if (v) this.updateTrajectories(new Date());
  },

  // ── Diffuse Milky Way nebula glow ──────────────────────────────
  _buildMilkyWayGlow() {
    const glows = [
      { ra:17.76, dec:-28.9, size:240, r:255, g:165, b: 40, op:0.78 }, // Galactic center — deep amber
      { ra:18.10, dec:-24.4, size:195, r:255, g:130, b: 45, op:0.65 }, // M8/M20 Lagoon/Trifid — vivid orange
      { ra:17.00, dec:-40.0, size:210, r:255, g:140, b: 50, op:0.62 }, // Scorpius/Ara — deep orange
      { ra:16.50, dec:-23.0, size:180, r:255, g:100, b: 70, op:0.55 }, // Rho Oph — saturated red/orange
      { ra:16.00, dec:-28.0, size:160, r:255, g: 80, b: 55, op:0.45 }, // Scorpius dark cloud core
      { ra:18.30, dec:-16.0, size:165, r:255, g:170, b: 80, op:0.52 }, // M17/M16 Eagle/Swan region
      { ra:17.45, dec: -0.5, size:140, r:255, g: 55, b:100, op:0.42 }, // Eagle Nebula — pink
      { ra:18.50, dec: -9.5, size:160, r:235, g:205, b:155, op:0.45 }, // Scutum cloud — warm
      { ra:19.00, dec:  3.5, size:155, r:175, g:190, b:255, op:0.42 }, // Aquila rift — electric blue
      { ra:20.37, dec: 41.5, size:205, r:140, g:185, b:255, op:0.60 }, // Cygnus X — vivid blue
      { ra:21.00, dec: 48.0, size:170, r:165, g:200, b:255, op:0.48 }, // Cygnus/Lacerta
      { ra:22.20, dec: 58.0, size:150, r:190, g:215, b:255, op:0.38 }, // Cepheus
      { ra: 0.50, dec: 60.5, size:158, r:205, g:222, b:255, op:0.42 }, // Cassiopeia — blue-white
      { ra: 2.35, dec: 57.0, size:162, r:198, g:218, b:255, op:0.40 }, // Perseus arm
      { ra: 5.60, dec: -5.4, size:185, r:255, g:185, b:110, op:0.52 }, // Orion — warm gold
      { ra: 5.35, dec: -5.3, size:140, r:255, g: 70, b:115, op:0.40 }, // Orion Nebula M42 — magenta
      { ra: 7.50, dec:-25.0, size:148, r:180, g:200, b:255, op:0.36 }, // Puppis/Vela — blue
      { ra:10.75, dec:-59.7, size:168, r:155, g:190, b:255, op:0.44 }, // Eta Carinae — intense blue
      { ra:13.00, dec:-60.0, size:152, r:185, g:208, b:255, op:0.38 }, // Centaurus/Crux
      { ra:15.00, dec:-55.0, size:148, r:215, g:205, b:255, op:0.35 }, // Norma — violet tint
    ];

    this.mwGlowGroup = new THREE.Group();
    this.scene.add(this.mwGlowGroup);

    glows.forEach(gp => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const cx2 = cv.getContext('2d');
      const grd = cx2.createRadialGradient(64,64,0, 64,64,64);
      grd.addColorStop(0,    `rgba(${gp.r},${gp.g},${gp.b},1.00)`);
      grd.addColorStop(0.25, `rgba(${gp.r},${gp.g},${gp.b},0.95)`);
      grd.addColorStop(0.55, `rgba(${gp.r},${gp.g},${gp.b},0.70)`);
      grd.addColorStop(0.80, `rgba(${gp.r},${gp.g},${gp.b},0.28)`);
      grd.addColorStop(1,    `rgba(${gp.r},${gp.g},${gp.b},0)`);
      cx2.fillStyle = grd; cx2.fillRect(0,0,128,128);

      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(cv),
        transparent:true, blending:THREE.AdditiveBlending,
        depthWrite:false, opacity:gp.op
      }));
      spr.scale.set(gp.size, gp.size, 1);
      spr.userData = { ra: gp.ra, dec: gp.dec, baseOp: gp.op };
      this.mwGlowGroup.add(spr);
    });
  },

  updateMilkyWayGlow(date) {
    if (!this.mwGlowGroup) return;
    const lst = computeLST(date, Astro.lon);
    const vis = 1 - this._dayFactor;
    this.mwGlowGroup.children.forEach(spr => {
      const r = fastAltAz(spr.userData.ra, spr.userData.dec, Astro.lat, lst);
      spr.position.copy(Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 20));
      spr.visible = r.alt > -15;
      spr.material.opacity = spr.userData.baseOp * vis;
    });
  },

  // ── Wide diffuse Milky Way band — the continuous "milky wash" ─────
  // This is the broad soft light you see in dark-sky photos: an arc of
  // unresolved starlight and gas that blends into a glowing band.
  _buildDiffuseBand() {
    this.diffuseBandGroup = new THREE.Group();
    this.scene.add(this.diffuseBandGroup);

    // [ra_h, dec_d, scaleW, scaleH, r, g, b, op]
    const patches = [
      [17.76, -28.9, 360, 100, 255, 180,  50, 0.42],  // Core — rich amber wash
      [18.10, -24.0, 320,  92, 255, 160,  50, 0.36],  // Sagittarius arm
      [17.00, -38.0, 320,  95, 255, 150,  55, 0.34],  // Scorpius/Ara
      [16.20, -26.0, 300,  88, 255, 130,  60, 0.32],  // Rho Oph region
      [18.50, -10.0, 290,  85, 242, 218, 175, 0.30],  // Scutum warm wash
      [19.00,   3.5, 278,  82, 190, 200, 255, 0.28],  // Aquila — blue
      [20.37,  41.5, 325,  95, 155, 195, 255, 0.34],  // Cygnus — electric blue
      [21.00,  48.0, 285,  84, 185, 210, 255, 0.28],  // Cygnus N
      [22.20,  58.0, 270,  80, 205, 220, 255, 0.25],  // Cepheus
      [ 0.50,  60.5, 270,  80, 212, 226, 255, 0.26],  // Cassiopeia
      [ 2.35,  57.0, 270,  80, 210, 224, 255, 0.24],  // Perseus
      [ 5.00,  18.0, 258,  76, 218, 224, 255, 0.22],  // Auriga
      [ 5.60,  -5.4, 300,  88, 255, 208, 158, 0.30],  // Orion — warm glow
      [ 7.50, -25.0, 258,  76, 200, 214, 255, 0.22],  // Puppis
      [10.75, -59.7, 278,  82, 178, 200, 255, 0.25],  // Eta Carinae
      [13.00, -60.0, 265,  78, 195, 212, 255, 0.23],  // Centaurus/Crux
      [15.00, -55.0, 260,  78, 212, 208, 255, 0.22],  // Norma
    ];

    patches.forEach(([ra, dec, sw, sh, r, g, b, op]) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const ctx = cv.getContext('2d');
      const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grd.addColorStop(0,    `rgba(${r},${g},${b},1.0)`);
      grd.addColorStop(0.30, `rgba(${r},${g},${b},0.82)`);
      grd.addColorStop(0.58, `rgba(${r},${g},${b},0.40)`);
      grd.addColorStop(0.82, `rgba(${r},${g},${b},0.10)`);
      grd.addColorStop(1,    `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, 128, 128);

      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(cv),
        transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, opacity: op
      }));
      spr.scale.set(sw, sh * 0.30, 1);
      spr.userData = { ra, dec, baseOp: op };
      this.diffuseBandGroup.add(spr);
    });
  },

  updateDiffuseBand(date) {
    if (!this.diffuseBandGroup) return;
    const lst = computeLST(date, Astro.lon);
    const vis = 1 - this._dayFactor;
    this.diffuseBandGroup.children.forEach(spr => {
      const r = fastAltAz(spr.userData.ra, spr.userData.dec, Astro.lat, lst);
      spr.position.copy(Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 35));
      spr.visible = r.alt > -18;
      spr.material.opacity = spr.userData.baseOp * vis;
    });
  },

  // ── Great Rift dark dust lanes ─────────────────────────────────
  // The dark rift splits the galactic band from Cygnus down through Sagittarius.
  // These NormalBlending sprites darken whatever bright MW glow is behind them,
  // creating the characteristic two-lane appearance seen from dark sites.
  _buildDustLanes() {
    this.dustLaneGroup = new THREE.Group();
    this.scene.add(this.dustLaneGroup);

    // [ra_h, dec_d, scaleW, scaleH, opacity]
    const lanes = [
      // Sagittarius / galactic center — densest dust
      [17.1,  -28.0, 330, 64, 0.70],
      [17.5,  -22.5, 305, 60, 0.68],
      [17.9,  -15.0, 278, 54, 0.62],
      // Ophiuchus / Serpens rift
      [18.2,   -8.5, 258, 50, 0.58],
      [18.6,   -2.0, 242, 47, 0.53],
      // Aquila dark nebulae
      [19.0,    5.0, 228, 44, 0.48],
      [19.4,   11.5, 216, 42, 0.44],
      // Vulpecula / Sagitta
      [19.9,   22.0, 208, 40, 0.40],
      // Cygnus rift — northern split
      [20.4,   35.0, 218, 43, 0.43],
      [20.7,   42.5, 208, 40, 0.40],
      // Coal Sack (Southern Cross / Crux)
      [12.5,  -63.0, 200, 40, 0.65],
    ];

    lanes.forEach(([ra, dec, sw, sh, op]) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const ctx = cv.getContext('2d');
      const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grd.addColorStop(0,    'rgba(0,0,0,1.0)');
      grd.addColorStop(0.28, 'rgba(0,0,0,0.90)');
      grd.addColorStop(0.55, 'rgba(0,0,0,0.52)');
      grd.addColorStop(0.80, 'rgba(0,0,0,0.14)');
      grd.addColorStop(1,    'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, 128, 128);

      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(cv),
        transparent: true,
        blending: THREE.NormalBlending,
        depthWrite: false,
        opacity: op,
      }));
      spr.scale.set(sw, sh * 0.22, 1);
      spr.renderOrder = 5;   // composite over the bright MW layers
      spr.userData = { ra, dec, baseOp: op };
      this.dustLaneGroup.add(spr);
    });
  },

  updateDustLanes(date) {
    if (!this.dustLaneGroup) return;
    const lst = computeLST(date, Astro.lon);
    const vis = 1 - this._dayFactor;
    this.dustLaneGroup.children.forEach(spr => {
      const r = fastAltAz(spr.userData.ra, spr.userData.dec, Astro.lat, lst);
      spr.position.copy(Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 22));
      spr.visible = r.alt > -18;
      spr.material.opacity = spr.userData.baseOp * vis;
    });
  },

  // ── Faint background star field (dark-sky realism) ─────────────
  _buildBackgroundStarField() {
    let seed = 54321;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const N = 14000;
    const positions = new Float32Array(N * 3);
    const colors    = new Float32Array(N * 3);
    const sizes     = new Float32Array(N);

    this.bgStars = [];
    for (let i = 0; i < N; i++) {
      const ra  = rng() * 24;
      const dec = rng() * 180 - 90;
      const mag = 6.0 + rng() * 2.2;
      const bv  = rng() * 1.6;
      this.bgStars.push({ ra, dec, mag, bv });
      positions[i*3]=0; positions[i*3+1]=0; positions[i*3+2]=0;
      const rgb = Astro.bvToRGB(bv);
      const br  = Math.max(0.18, (8.2 - mag) * 0.24);
      colors[i*3]=rgb[0]*br; colors[i*3+1]=rgb[1]*br; colors[i*3+2]=rgb[2]*br;
      sizes[i] = Math.max(0.9, (8.2 - mag) * 0.48);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',  new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('starColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('starSize',  new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: { uDayFactor: { value: 0 } },
      vertexShader: `
        attribute float starSize; attribute vec3 starColor; varying vec3 vColor;
        uniform float uDayFactor;
        varying float vVis;
        void main() {
          vColor = starColor; gl_PointSize = starSize;
          float alt     = asin(clamp(position.y / ${SKY_RADIUS.toFixed(1)}, -1.0, 1.0));
          float airmass = 1.0 / max(sin(alt), 0.05);
          float extMul  = pow(10.0, -0.4 * 0.28 * (airmass - 1.0));
          vVis = extMul * (1.0 - uDayFactor);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: `
        varying vec3  vColor;
        varying float vVis;
        void main() {
          vec2 pc = gl_PointCoord - 0.5; float d = length(pc)*2.0;
          if (d > 1.0) discard;
          float a = (1.0 - smoothstep(0.0, 1.0, d)) * 0.78;
          gl_FragColor = vec4(vColor, a * vVis);
        }
      `,
      transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
    });
    this.bgPoints = new THREE.Points(geo, mat);
    this.scene.add(this.bgPoints);
  },

  updateBackgroundStars(date) {
    if (!this.bgPoints || !this.bgStars.length) return;
    this.bgPoints.material.uniforms.uDayFactor.value = this._dayFactor;
    const lst = computeLST(date, Astro.lon);
    const pos = this.bgPoints.geometry.attributes.position;
    for (let i = 0; i < this.bgStars.length; i++) {
      const s = this.bgStars[i];
      const r = fastAltAz(s.ra, s.dec, Astro.lat, lst);
      const v = Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 7);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
  },
};
