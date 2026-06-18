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

  // Extra star layers
  bgPoints: null, bgStars: [],
  mwGlowGroup: null,

  // Toggles
  showLabels: true, showConstellations: true, showISS: true,
  onObjectClick: null,

  // Time accumulator for twinkle
  _time: 0,

  init(canvasEl, appDivEl) {
    this.canvas  = canvasEl;
    this.appDiv  = appDivEl;

    this.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, alpha: true, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x000000, 0);

    this.scene  = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 1000);
    this.camera.position.set(0,0,0);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    this._buildGround();
    this._buildGrid();
    this._buildStarField();
    this._buildMilkyWay();
    this._buildMilkyWayGlow();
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
      sizes[i] = Math.max(2.0, Math.min(8.0, (6.5 - mag) * 1.15));
      ids[i] = i;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',  new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('starColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('starSize',  new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('starId',    new THREE.BufferAttribute(ids, 1));

    this.starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute float starSize;
        attribute vec3  starColor;
        attribute float starId;
        uniform   float uTime;
        varying   vec3  vColor;
        varying   float vAlpha;
        void main() {
          vColor = starColor;
          // Subtle twinkle — each star has its own phase
          float t = uTime * 0.8 + starId * 2.39996;
          float twinkle = 1.0 + 0.10*sin(t) + 0.06*sin(t*1.7 + 1.3);
          vAlpha = twinkle;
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
          float core = 1.0 - smoothstep(0.0, 0.25, d);
          float halo = 1.0 - smoothstep(0.0, 1.0,  d);
          float a    = core * 0.95 + halo * 0.55;
          gl_FragColor = vec4(vColor + core*0.15, a * vAlpha);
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
    this.mwStars = generateGalacticStars(22000);
    const N = this.mwStars.length;
    const positions = new Float32Array(N * 3);
    const colors    = new Float32Array(N * 3);
    const sizes     = new Float32Array(N);

    this.mwStars.forEach((s, i) => {
      positions[i*3]=0; positions[i*3+1]=0; positions[i*3+2]=0;
      const rgb = Astro.bvToRGB(s.bv);
      const brightness = Math.max(0.60, (8.5 - s.mag) * 0.42);
      colors[i*3]=rgb[0]*brightness; colors[i*3+1]=rgb[1]*brightness; colors[i*3+2]=rgb[2]*brightness;
      sizes[i] = Math.max(1.6, (8.5 - s.mag) * 0.70);
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',  new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('starColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('starSize',  new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `
        attribute float starSize;
        attribute vec3  starColor;
        varying vec3 vColor;
        void main() {
          vColor = starColor;
          gl_PointSize = starSize;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          vec2  pc = gl_PointCoord - 0.5;
          float d  = length(pc)*2.0;
          if (d > 1.0) discard;
          float a = (1.0 - smoothstep(0.0, 0.82, d)) * 0.92;
          gl_FragColor = vec4(vColor, a);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });

    this.mwPoints = new THREE.Points(geo, mat);
    this.scene.add(this.mwPoints);
  },

  updateMilkyWay(date) {
    if (!this.mwPoints || !this.mwStars.length) return;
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
      spr.userData = { type:'planet', ...p };
      spr.visible  = false;
      this.scene.add(spr);
      this.planetSprites[p.name] = spr;

      const lbl = document.createElement('div');
      lbl.className = 'sky-label planet';
      lbl.textContent = p.name;
      this.appDiv.appendChild(lbl);
      this.planetLabels[p.name] = lbl;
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
      this._updateLabel(lbl, v, above && this.showLabels);
    });
  },

  // ── Moon ──────────────────────────────────────────────────────
  _buildMoonSprite() {
    const mat = new THREE.SpriteMaterial({
      map: this._createMoonTex(0), transparent: true, depthWrite: false
    });
    this.moonSprite = new THREE.Sprite(mat);
    this.moonSprite.scale.set(24, 24, 1);
    this.moonSprite.userData = { type:'moon', name:'Moon' };
    this.moonSprite.visible  = false;
    this.scene.add(this.moonSprite);

    this.moonLabel = document.createElement('div');
    this.moonLabel.className = 'sky-label moon';
    this.moonLabel.textContent = 'Moon';
    this.appDiv.appendChild(this.moonLabel);
  },

  _createMoonTex(phase) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const cx = 64, r = 50;

    // Outer glow
    const g = ctx.createRadialGradient(cx,cx,30,cx,cx,64);
    g.addColorStop(0,'rgba(220,220,255,.08)');
    g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0,0,128,128);

    // Moon disc
    ctx.beginPath(); ctx.arc(cx,cx,r,0,Math.PI*2);
    ctx.fillStyle = '#d8d8ea'; ctx.fill();

    // Phase shadow
    ctx.save();
    ctx.beginPath(); ctx.arc(cx,cx,r,0,Math.PI*2); ctx.clip();
    ctx.fillStyle = 'rgba(0,4,18,.9)';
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

    const phase = Astro.getMoonPhase(date);
    this.moonSprite.material.map = this._createMoonTex(phase);
    this.moonSprite.material.map.needsUpdate = true;
    this.moonSprite.userData.phase = phase;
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
    if (!spr || !spr.visible) return;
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
    if (typeof ISS !== 'undefined' && ISS.sprite) all.push(ISS.sprite);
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
    // Key bright nebula/cloud positions along the Milky Way (RA hours, Dec degrees)
    const glows = [
      { ra:17.76, dec:-28.9, size:160, r:255, g:200, b:100, op:0.42 }, // Galactic center — amber core
      { ra:18.10, dec:-24.4, size:120, r:255, g:180, b: 80, op:0.34 }, // M8 Lagoon / Sagittarius
      { ra:18.50, dec: -9.5, size:100, r:220, g:200, b:160, op:0.24 }, // Scutum cloud
      { ra:19.00, dec:  3.5, size: 95, r:200, g:190, b:255, op:0.22 }, // Aquila rift — blue-ish
      { ra:20.37, dec: 41.5, size:130, r:180, g:210, b:255, op:0.32 }, // Cygnus X — blue
      { ra:22.20, dec: 58.0, size: 85, r:200, g:225, b:255, op:0.18 }, // Cepheus
      { ra: 0.50, dec: 60.5, size: 90, r:215, g:230, b:255, op:0.22 }, // Cassiopeia
      { ra: 2.35, dec: 57.0, size: 95, r:210, g:225, b:255, op:0.22 }, // Perseus arm
      { ra: 5.60, dec: -5.4, size:110, r:255, g:210, b:160, op:0.28 }, // Orion — warm orange
      { ra: 7.50, dec:-25.0, size: 80, r:200, g:185, b:230, op:0.18 }, // Puppis/Vela
      { ra:10.75, dec:-59.7, size: 95, r:185, g:205, b:255, op:0.22 }, // Eta Carinae — blue
      { ra:13.00, dec:-60.0, size: 82, r:200, g:215, b:255, op:0.18 }, // Centaurus
      { ra:16.50, dec:-23.0, size: 90, r:255, g:185, b:130, op:0.24 }, // Rho Oph — reddish
      { ra:17.00, dec:-40.0, size:110, r:255, g:190, b:100, op:0.32 }, // Near galactic center
    ];

    this.mwGlowGroup = new THREE.Group();
    this.scene.add(this.mwGlowGroup);

    glows.forEach(gp => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const cx2 = cv.getContext('2d');
      const grd = cx2.createRadialGradient(64,64,0, 64,64,64);
      grd.addColorStop(0,    `rgba(${gp.r},${gp.g},${gp.b},1.00)`);
      grd.addColorStop(0.30, `rgba(${gp.r},${gp.g},${gp.b},0.90)`);
      grd.addColorStop(0.60, `rgba(${gp.r},${gp.g},${gp.b},0.60)`);
      grd.addColorStop(0.85, `rgba(${gp.r},${gp.g},${gp.b},0.20)`);
      grd.addColorStop(1,    `rgba(${gp.r},${gp.g},${gp.b},0)`);
      cx2.fillStyle = grd; cx2.fillRect(0,0,128,128);

      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(cv),
        transparent:true, blending:THREE.AdditiveBlending,
        depthWrite:false, opacity:gp.op
      }));
      spr.scale.set(gp.size, gp.size, 1);
      spr.userData = { ra: gp.ra, dec: gp.dec };
      this.mwGlowGroup.add(spr);
    });
  },

  updateMilkyWayGlow(date) {
    if (!this.mwGlowGroup) return;
    const lst = computeLST(date, Astro.lon);
    this.mwGlowGroup.children.forEach(spr => {
      const r = fastAltAz(spr.userData.ra, spr.userData.dec, Astro.lat, lst);
      spr.position.copy(Astro.altAzToVec3(r.alt, r.az, SKY_RADIUS - 20));
      spr.visible = r.alt > -15;
    });
  },

  // ── Faint background star field (dark-sky realism) ─────────────
  _buildBackgroundStarField() {
    let seed = 54321;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const N = 6000;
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
      const br  = Math.max(0.12, (8.2 - mag) * 0.16);
      colors[i*3]=rgb[0]*br; colors[i*3+1]=rgb[1]*br; colors[i*3+2]=rgb[2]*br;
      sizes[i] = Math.max(0.8, (8.2 - mag) * 0.32);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',  new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('starColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('starSize',  new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `
        attribute float starSize; attribute vec3 starColor; varying vec3 vColor;
        void main() {
          vColor = starColor; gl_PointSize = starSize;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          vec2 pc = gl_PointCoord - 0.5; float d = length(pc)*2.0;
          if (d > 1.0) discard;
          float a = (1.0 - smoothstep(0.0, 1.0, d)) * 0.78;
          gl_FragColor = vec4(vColor, a);
        }
      `,
      transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
    });
    this.bgPoints = new THREE.Points(geo, mat);
    this.scene.add(this.bgPoints);
  },

  updateBackgroundStars(date) {
    if (!this.bgPoints || !this.bgStars.length) return;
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
