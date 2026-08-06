// UI: sidebars, clock, object detail panel, compass, planet list

const UI = {
  init() {
    this._initSidebarToggles();
    this._initTopBarToggles();
    this._initChangeLocation();
    this._initSidebarClicks();
  },

  // ── Sidebar collapse / expand ──────────────────────────────────
  _initSidebarToggles() {
    const leftSB  = document.getElementById('left-sidebar');
    const rightSB = document.getElementById('right-sidebar');
    const leftBtn = document.getElementById('left-toggle');
    const rightBtn = document.getElementById('right-toggle');

    leftBtn.addEventListener('click', () => {
      leftSB.classList.toggle('collapsed');
      leftBtn.textContent = leftSB.classList.contains('collapsed') ? '▶' : '◀';
    });

    rightBtn.addEventListener('click', () => {
      rightSB.classList.toggle('visible');
      rightBtn.textContent = rightSB.classList.contains('visible') ? '▶' : '◀';
    });
  },

  // ── Top bar toggles ────────────────────────────────────────────
  _initTopBarToggles() {
    document.getElementById('toggle-constellations').addEventListener('change', e => {
      Constellations.setVisible(e.target.checked);
      Sky.showConstellations = e.target.checked;
    });
    document.getElementById('toggle-labels').addEventListener('change', e => {
      Sky.showLabels = e.target.checked;
      Constellations.setLabelsVisible(e.target.checked);
    });
    document.getElementById('toggle-iss').addEventListener('change', e => {
      ISS.setVisible(e.target.checked);
      Sky.showISS = e.target.checked;
    });
    document.getElementById('toggle-grid').addEventListener('change', e => {
      Sky.setGridVisible(e.target.checked);
    });
    document.getElementById('toggle-paths').addEventListener('change', e => {
      Sky.setTrajectoriesVisible(e.target.checked);
    });
    document.getElementById('toggle-dso').addEventListener('change', e => {
      DSO.setVisible(e.target.checked);
    });
  },

  // ── Sidebar click-to-track ─────────────────────────────────────
  _initSidebarClicks() {
    // Moon section — click to track
    const moonWidget = document.querySelector('.moon-widget');
    if (moonWidget) {
      moonWidget.style.cursor = 'pointer';
      moonWidget.title = 'Click to track the Moon';
      moonWidget.addEventListener('click', () => {
        Sky.focusOnObject('Moon');
      });
    }

    // Helper: wire up a satellite name label to pan + open detail panel
    const _wireSatLabel = (labelId, skyName, getSpr) => {
      const el = document.getElementById(labelId);
      if (!el) return;
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => {
        if (typeof ISS === 'undefined') return;
        const spr = getSpr();
        if (spr) Sky.focusOnObject(skyName);          // always pan, even below horizon
        if (spr && Sky.onObjectClick) Sky.onObjectClick(spr.userData);
      });
    };

    _wireSatLabel('iss-sat-label',    'ISS',    () => ISS.sprite);
    _wireSatLabel('hubble-sat-label', 'Hubble', () => ISS.hubbleSprite);
    _wireSatLabel('jwst-sat-label',   'JWST',   () => ISS.jwstSprite);
  },

  _initChangeLocation() {
    document.getElementById('change-location').addEventListener('click', () => {
      // Fade back to loading screen
      const app = document.getElementById('app');
      const loading = document.getElementById('loading-screen');
      app.classList.add('hidden');
      loading.classList.remove('fade-out', 'hidden');
      document.getElementById('zip-input').value = '';
      document.getElementById('zip-error').textContent = '';
      ISS.stopPolling();
    });
  },

  // ── Live clock ─────────────────────────────────────────────────
  updateClock() {
    const now = new Date();
    const clockEl = document.getElementById('live-clock');
    if (clockEl) {
      clockEl.textContent = now.toLocaleTimeString([], {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
    }
    const utcEl = document.getElementById('obs-utc');
    if (utcEl) {
      utcEl.textContent = now.toUTCString().replace('GMT', 'UTC').slice(0, -4);
    }
    const localEl = document.getElementById('obs-local');
    if (localEl) {
      localEl.textContent = now.toLocaleString([], {
        month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    }
  },

  // ── Observer info ──────────────────────────────────────────────
  setObserverInfo(locationName, lat, lon) {
    const loc = document.getElementById('obs-location');
    const ll  = document.getElementById('obs-latlon');
    if (loc) loc.textContent = locationName || 'Unknown';
    if (ll) {
      const latStr = Math.abs(lat).toFixed(4) + '° ' + (lat >= 0 ? 'N' : 'S');
      const lonStr = Math.abs(lon).toFixed(4) + '° ' + (lon >= 0 ? 'E' : 'W');
      ll.textContent = latStr + ', ' + lonStr;
    }
  },

  // ── Moon sidebar ───────────────────────────────────────────────
  updateMoonInfo(date, observer) {
    const phase = Astro.getMoonPhase(date);
    const illum = Astro.getMoonIllumination(date);
    const { name, icon } = Astro.getMoonPhaseName(phase);
    const riseSet = Astro.getRiseSet('Moon', date);
    const phases  = Astro.getNextMoonPhases(date);

    const setEl = id => { const el = document.getElementById(id); return v => { if (el) el.textContent = v; }; };
    setEl('moon-phase-icon')(icon);
    setEl('moon-phase-name')(name);
    setEl('moon-illum')((illum * 100).toFixed(1) + '% illuminated');
    setEl('moon-rise')(Astro.formatTime(riseSet.rise));
    setEl('moon-transit')(Astro.formatTime(riseSet.transit));
    setEl('moon-set')(Astro.formatTime(riseSet.set));
    setEl('next-full')(Astro.formatDate(phases.nextFull));
    setEl('next-new')(Astro.formatDate(phases.nextNew));
  },

  // ── Planet visibility list ─────────────────────────────────────
  updatePlanetList(date) {
    const container = document.getElementById('planet-visibility');
    if (!container) return;
    container.innerHTML = '';

    const PLANET_COLORS = {
      Mercury:'#b0aba5', Venus:'#f5e4a0', Mars:'#e05840',
      Jupiter:'#e8c97b', Saturn:'#e8d898', Uranus:'#7de8e0', Neptune:'#5b8fff'
    };
    const PLANET_SYMBOLS = {
      Mercury:'☿', Venus:'♀', Mars:'♂',
      Jupiter:'♃', Saturn:'♄', Uranus:'♅', Neptune:'♆'
    };

    const planets = ['Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'];
    planets.forEach(name => {
      const res = Astro.getBodyAltAz(name, date);
      if (!res) return;
      const alt   = res.alt;
      const above = alt > 0;
      const good  = alt > 15;  // comfortably visible

      // Get rise/set for today
      const rs = Astro.getRiseSet(name, date);

      let badge = '', badgeClass = '';
      if (good) {
        badge = '● VISIBLE'; badgeClass = 'badge-visible';
      } else if (alt > 0) {
        badge = '▲ LOW'; badgeClass = 'badge-low';
      } else if (rs.rise) {
        badge = 'Rises ' + Astro.formatTime(rs.rise); badgeClass = 'badge-set';
      } else {
        badge = 'Not visible'; badgeClass = 'badge-set';
      }

      const row = document.createElement('div');
      row.className = 'planet-row ' + (above ? 'planet-above' : 'planet-below');
      row.innerHTML = `
        <div class="planet-dot" style="background:${PLANET_COLORS[name]}; box-shadow: 0 0 5px ${PLANET_COLORS[name]}"></div>
        <div class="planet-main">
          <div class="planet-name-row">
            <span class="planet-name">${PLANET_SYMBOLS[name]} ${name}</span>
            <span class="planet-badge ${badgeClass}">${badge}</span>
          </div>
          <div class="planet-sub">
            ${above ? `Alt: ${alt.toFixed(1)}°` : ''}
            ${rs.transit ? ' · Best: ' + Astro.formatTime(rs.transit) : ''}
          </div>
        </div>
      `;
      row.title = `Click to track ${name}`;
      row.addEventListener('click', () => {
        Sky.focusOnObject(name);
      });
      container.appendChild(row);
    });
  },

  // ── Object detail panel (right sidebar) ───────────────────────
  showObjectDetail(data) {
    const rightSB = document.getElementById('right-sidebar');
    rightSB.classList.add('visible');
    document.getElementById('right-toggle').textContent = '▶';
    document.getElementById('obj-no-selection').classList.add('hidden');
    document.getElementById('obj-detail').classList.remove('hidden');
    this._clearNASAImage();

    const PLANET_SYMBOLS = {
      Sun:'☀', Moon:'🌕', Mercury:'☿', Venus:'♀', Mars:'♂',
      Jupiter:'♃', Saturn:'♄', Uranus:'♅', Neptune:'♆', ISS:'🛸', star:'★'
    };
    const PLANET_DESCS = {
      Sun:     'Our star. 109× Earth\'s diameter. Surface ~5,500°C. Produces energy by fusing 600 million tonnes of hydrogen per second.',
      Moon:    'Earth\'s only natural satellite. 384,400 km away. Formed from a giant impact ~4.5 billion years ago. Causes tides.',
      Mercury: 'Closest planet to the Sun. No atmosphere; temperature swings from −180°C to 430°C. Visible near horizon at twilight.',
      Venus:   'Brightest planet. A CO₂ atmosphere traps heat to 465°C — hotter than Mercury. Spins backwards and very slowly.',
      Mars:    'The Red Planet. Iron-oxide dust covers its surface. Home to Olympus Mons (22 km tall) and a global dust storm belt.',
      Jupiter: 'Largest planet — 1,300 Earths fit inside. The Great Red Spot is a storm raging 400+ years. Has 95 known moons.',
      Saturn:  'Lord of the rings. Rings span 282,000 km but are only ~10 m thick. So light it could float on water. 146 moons.',
      Uranus:  'Ice giant tilted 98° — orbits the Sun on its side. Coldest atmosphere (−224°C). 28 moons named after Shakespeare.',
      Neptune: 'Farthest planet. Winds top 2,100 km/h — fastest in the solar system. Takes 165 years to orbit the Sun.',
      ISS:     'International Space Station. Orbits ~408 km above Earth at 27,600 km/h. Continuously inhabited since November 2000.',
      Hubble:  'Hubble Space Telescope. Orbits 540 km above Earth. Has captured imagery of objects 13.4 billion light-years away since 1990.',
      JWST:    'James Webb Space Telescope. Orbits the Sun–Earth L2 point 1.5 million km from Earth. Launched Christmas Day 2021. Observes in infrared — its golden 6.5 m mirror has captured galaxies 13.6 billion light-years away, just 100 million years after the Big Bang.',
    };

    const set  = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val ?? '—'; };

    if (data.type === 'dso') {
      // ── Deep Sky Object ──────────────────────────────────────
      const typeColors = {
        galaxy:'#ffe8a0', emission:'#ff7090', planetary:'#50e8ff',
        globular:'#ffd880', open:'#a0c8ff', supernova:'#ff9040'
      };
      document.getElementById('obj-symbol').textContent =
        data.dsoType === 'galaxy' ? '🌌' :
        data.dsoType === 'emission' ? '☁' :
        data.dsoType === 'planetary' ? '⊙' :
        data.dsoType === 'globular' ? '✦' :
        data.dsoType === 'open' ? '✳' : '💥';
      document.getElementById('obj-symbol').style.color = typeColors[data.dsoType] || '#fff';
      set('obj-name', `${data.name}${data.id ? '  (' + data.id + ')' : ''}`);
      document.getElementById('obj-type').textContent = data.typeLabel || 'Deep Sky Object';
      const altAz = (() => {
        const lst = computeLST(new Date(), Astro.lon);
        return fastAltAz(data.ra_h, data.dec_d, Astro.lat, lst);
      })();
      set('obj-alt',     altAz.alt.toFixed(2) + '°');
      set('obj-az',      altAz.az.toFixed(2)  + '°');
      set('obj-mag',     `~${(data.angSizeMins / 60).toFixed(2)}° apparent size`);
      set('obj-dist',    '—');
      set('obj-rise',    '—');
      set('obj-transit', '—');
      set('obj-set',     '—');
      document.getElementById('obj-extra-info').textContent =
        `RA ${data.ra_h.toFixed(3)} h  ·  Dec ${data.dec_d.toFixed(2)}°  ·  ${data.angSizeMins} arcmin`;
      document.getElementById('obj-description').textContent = data.desc || '';

      // Fetch NASA image asynchronously
      if (typeof DSO !== 'undefined') {
        DSO.fetchNASAImage(data.name, data.id).then(result => {
          if (result?.thumb) this._showNASAImage(result.thumb, result.title);
        });
      }

      // Smooth focus on the object
      Sky.focusOnAltAz(altAz.alt, altAz.az);

    } else if (data.type === 'star') {
      // ── Star ────────────────────────────────────────────────
      document.getElementById('obj-symbol').textContent = '★';
      document.getElementById('obj-symbol').style.color = '';
      set('obj-name', data.name || 'Unnamed Star');
      document.getElementById('obj-type').textContent = 'Star';
      set('obj-alt',  data.alt  != null ? data.alt.toFixed(2)  + '°' : '—');
      set('obj-az',   data.az   != null ? data.az.toFixed(2)   + '°' : '—');
      set('obj-mag',  data.mag  != null ? data.mag.toFixed(2)       : '—');
      set('obj-dist', '—');
      set('obj-rise', '—'); set('obj-transit', '—'); set('obj-set', '—');
      const bv = data.bv;
      let spectral = 'Unknown';
      if      (bv < -0.30) spectral = 'O / B — Hot Blue';
      else if (bv < -0.02) spectral = 'B — Blue-White';
      else if (bv <  0.15) spectral = 'A — White';
      else if (bv <  0.30) spectral = 'F — Yellow-White';
      else if (bv <  0.58) spectral = 'G — Yellow (Sun-like)';
      else if (bv <  0.81) spectral = 'K — Orange';
      else                 spectral = 'M — Red Giant';
      document.getElementById('obj-extra-info').textContent =
        `Spectral type: ${spectral}  ·  RA ${data.ra?.toFixed(3)}h  Dec ${data.dec?.toFixed(2)}°`;
      document.getElementById('obj-description').textContent =
        `Visual magnitude ${data.mag?.toFixed(2)}. Brighter = lower number. ` +
        `Sun = −26.7, Venus peak = −4.9, faintest naked-eye = +6.5.`;

      if (data.name && data.name !== `Star #${data.i}`) {
        DSO.fetchNASAImageByName(data.name + ' star').then(url => {
          if (url) this._showNASAImage(url, data.name);
        });
      }

    } else if (data.type === 'iss' || data.type === 'satellite') {
      // ── ISS / Hubble / JWST ───────────────────────────────────
      const name = data.name || 'ISS';
      const isJWST   = name === 'JWST';
      const isHubble = name === 'Hubble';
      document.getElementById('obj-symbol').textContent = isJWST ? '🌌' : isHubble ? '🔭' : '🛸';
      document.getElementById('obj-symbol').style.color = isJWST ? '#ffd040' : '';
      set('obj-name', name);
      document.getElementById('obj-type').textContent =
        isJWST ? 'Space Telescope (L2 Orbit)' : isHubble ? 'Space Telescope' : 'Space Station';
      set('obj-alt',  data.alt  != null ? data.alt.toFixed(2) + '°' : '—');
      set('obj-az',   data.az   != null ? data.az.toFixed(2)  + '°' : '—');
      set('obj-mag',  isJWST ? 'Invisible (infrared only)' : isHubble ? '~+1 to +3' : '−3 to −6 (brightest satellite)');
      set('obj-dist', isJWST ? '~1,500,000 km (L2)' : data.dist ? data.dist.toFixed(0) + ' km from you' : '—');
      set('obj-rise', '—'); set('obj-transit', '—'); set('obj-set', '—');
      const issLoc = (typeof ISS !== 'undefined') ? ISS.lastLocation : '—';
      document.getElementById('obj-extra-info').innerHTML =
        (name === 'ISS' ? `<span>Currently over: ${issLoc}</span><br>` : '') +
        `Orbital altitude: ~${isJWST ? '1,500,000' : isHubble ? '540' : '408'} km` +
        (isJWST ? ' (Sun–Earth L2)<br>Launch: 25 Dec 2021 · Mirror: 6.5 m (18 segments)' :
                  ` &nbsp;·&nbsp; Speed: ~27,600 km/h<br>Orbit period: ${isHubble ? '95' : '92'} min`);
      document.getElementById('obj-description').textContent = PLANET_DESCS[name] || PLANET_DESCS['ISS'];

      const nasaQuery = isJWST ? 'James Webb Space Telescope JWST galaxy' :
                        isHubble ? 'Hubble Space Telescope' :
                        'International Space Station';
      DSO.fetchNASAImageByName(nasaQuery).then(url => {
        if (url) this._showNASAImage(url, name);
      });

    } else {
      // ── Planet / Moon / Sun ──────────────────────────────────
      const bodyName = data.name || data.body || '';
      document.getElementById('obj-symbol').textContent = PLANET_SYMBOLS[bodyName] || '●';
      document.getElementById('obj-symbol').style.color = '';
      set('obj-name', bodyName);
      document.getElementById('obj-type').textContent =
        bodyName === 'Moon' ? 'Natural Satellite' :
        bodyName === 'Sun'  ? 'Star (G-type)' : 'Planet';
      set('obj-alt', data.alt != null ? data.alt.toFixed(2) + '°' : '—');
      set('obj-az',  data.az  != null ? data.az.toFixed(2)  + '°' : '—');

      const now = new Date();
      const bodyKey = data.body || bodyName;
      try {
        const illum = Astronomy.Illumination(bodyKey, now);
        set('obj-mag', illum.mag != null ? illum.mag.toFixed(2) : '—');
      } catch (e) { set('obj-mag', '—'); }
      set('obj-dist', Astro.getDistance(bodyKey, now));
      const rs = Astro.getRiseSet(bodyKey, now);
      set('obj-rise',    Astro.formatTime(rs.rise));
      set('obj-transit', Astro.formatTime(rs.transit));
      set('obj-set',     Astro.formatTime(rs.set));

      if (bodyName === 'Moon') {
        const phase = Astro.getMoonPhase(now);
        const illum2 = Astro.getMoonIllumination(now);
        const { name } = Astro.getMoonPhaseName(phase);
        document.getElementById('obj-extra-info').textContent =
          `Phase: ${name}  ·  ${(illum2*100).toFixed(1)}% illuminated  ·  Phase angle: ${phase.toFixed(1)}°`;
      } else if (bodyName === 'Saturn') {
        document.getElementById('obj-extra-info').textContent =
          'Ring system visible through binoculars or telescope. Currently tilted toward Earth.';
      } else {
        document.getElementById('obj-extra-info').textContent = '';
      }
      document.getElementById('obj-description').textContent = PLANET_DESCS[bodyName] || '';

      // NASA image
      const nasaQuery = bodyName === 'Moon' ? 'Moon lunar surface' :
                        bodyName === 'Sun'  ? 'Sun solar corona' :
                        bodyName + ' planet NASA';
      DSO.fetchNASAImageByName(nasaQuery).then(url => {
        if (url) this._showNASAImage(url, bodyName);
      });
    }
  },

  // ── NASA image helpers ─────────────────────────────────────────
  _showNASAImage(url, caption) {
    let box = document.getElementById('obj-nasa-img-box');
    if (!box) return;
    box.innerHTML = `
      <img src="${url}" alt="${caption}" onerror="this.parentElement.style.display='none'">
      <div class="nasa-img-caption">📸 NASA Image Library</div>
    `;
    box.style.display = 'block';
  },
  _clearNASAImage() {
    const box = document.getElementById('obj-nasa-img-box');
    if (box) { box.innerHTML = ''; box.style.display = 'none'; }
    const sym = document.getElementById('obj-symbol');
    if (sym) sym.style.color = '';
  },

  clearObjectDetail() {
    document.getElementById('obj-no-selection').classList.remove('hidden');
    document.getElementById('obj-detail').classList.add('hidden');
    this._clearNASAImage();
  },

  // ── Compass update ─────────────────────────────────────────────
  updateCardinalLabels() {
    const az = Sky.getCameraAzimuth();
    const w = window.innerWidth, h = window.innerHeight;
    const sl = document.getElementById('left-sidebar');
    const sbW = sl && !sl.classList.contains('collapsed') ? 270 : 20;
    const cx = (w - sbW) / 2 + sbW, cy = h / 2;
    const r = Math.min(cx, cy) * 0.82;

    const dirs = [
      { id: 'dir-n', offset: 0 },
      { id: 'dir-e', offset: 90 },
      { id: 'dir-s', offset: 180 },
      { id: 'dir-w', offset: 270 },
    ];

    dirs.forEach(({ id, offset }) => {
      const el = document.getElementById(id);
      if (!el) return;
      const angle = (offset - az + 360) % 360;
      const rad   = (angle - 90) * Math.PI / 180;
      const x     = cx + r * Math.cos(rad);
      const y     = cy + r * Math.sin(rad);
      el.style.left = x + 'px';
      el.style.top  = y + 'px';
      el.style.opacity = (Math.abs(Math.cos(rad + Math.PI / 2)) * 0.5 + 0.2).toFixed(2);
    });
  },
};
