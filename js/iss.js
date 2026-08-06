// ISS live tracking + over-flight location
// api.wheretheiss.at — free, no key
// Location: Nominatim reverse geocode (every 30s) with offline fallback

const ISS = {
  sprite: null, label: null,
  trail: [], trailLine: null,
  visible: true,
  lastAlt: null, lastAz: null, lastHeightKm: null,
  lastLocation: '—',
  lastLat: null, lastLon: null,
  pollInterval: null, hubblePollInterval: null, jwstUpdateInterval: null,
  lastGeocode: 0,
  obsLat: 0, obsLon: 0,

  // Hubble Space Telescope (NORAD 20580)
  hubbleSprite: null, hubbleLabel: null,
  hubbleLastAlt: null, hubbleLastAz: null,
  hubbleSatrec: null, hubbleTLEAge: 0,

  // James Webb Space Telescope (L2 orbit)
  jwstSprite: null, jwstLabel: null,
  jwstLastAlt: null, jwstLastAz: null,

  init(lat, lon) {
    this.obsLat = lat;
    this.obsLon = lon;
    this._buildSprite();
    this._buildTrail();
    this._buildHubbleSprite();
    this._buildJWSTSprite();
    this.startPolling();
  },

  _buildSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 32, 32);
    ctx.strokeStyle = 'rgba(80,255,120,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(8,16);  ctx.lineTo(24,16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16,8);  ctx.lineTo(16,24); ctx.stroke();

    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.sprite.scale.set(10, 10, 1);
    this.sprite.userData = { type:'iss', name:'ISS' };
    this.sprite.visible  = false;
    Sky.scene.add(this.sprite);

    this.label = document.createElement('div');
    this.label.className = 'sky-label iss';
    this.label.textContent = '🛸 ISS';
    Sky.appDiv.appendChild(this.label);
  },

  _buildTrail() {
    this.trailMat = new THREE.LineBasicMaterial({
      color: 0x30e060, transparent: true, opacity: 0.35,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.trailLine = new THREE.Line(new THREE.BufferGeometry(), this.trailMat);
    this.trailLine.visible = false;
    Sky.scene.add(this.trailLine);
  },

  startPolling() {
    this._fetch();
    this.pollInterval = setInterval(() => this._fetch(), 5000);
    // Hubble: load TLE once, then propagate locally every 10s
    this._loadHubbleTLE();
    this.hubblePollInterval = setInterval(() => this._propagateHubble(), 10000);
    // JWST: compute from Sun position (very slow mover — update every minute)
    this._updateJWST(new Date());
    this.jwstUpdateInterval = setInterval(() => this._updateJWST(new Date()), 60000);
  },

  stopPolling() {
    clearInterval(this.pollInterval);
    clearInterval(this.hubblePollInterval);
    clearInterval(this.jwstUpdateInterval);
  },

  async _fetch() {
    try {
      const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544');
      if (!res.ok) return;
      const d = await res.json();
      this.lastLat = d.latitude;
      this.lastLon = d.longitude;
      this._updatePosition(d.latitude, d.longitude, d.altitude);

      // Reverse geocode every 30 seconds
      const now = Date.now();
      if (now - this.lastGeocode > 30000) {
        this.lastGeocode = now;
        this._fetchLocation(d.latitude, d.longitude);
      }

      this._updateStatusUI(d);
    } catch (e) { /* silent fail */ }
  },

  _updatePosition(issLat, issLon, issAltKm) {
    const { alt, az, dist } = this._computeAltAz(this.obsLat, this.obsLon, issLat, issLon, issAltKm);
    this.lastAlt = alt; this.lastAz = az; this.lastHeightKm = issAltKm;
    this.sprite.userData.alt  = alt;
    this.sprite.userData.az   = az;
    this.sprite.userData.dist = dist;

    const v = Astro.altAzToVec3(alt, az, 470);
    this.sprite.position.copy(v);  // always current so panning below horizon works
    if (alt > -2) {
      this.sprite.visible = this.visible;
      this.trail.push(v.clone());
      if (this.trail.length > 14) this.trail.shift();
      this._updateTrail();
    } else {
      this.sprite.visible = false;
      this.label.style.display = 'none';
    }
  },

  _updateTrail() {
    if (this.trail.length < 2) return;
    this.trailLine.geometry.dispose();
    this.trailLine.geometry = new THREE.BufferGeometry().setFromPoints(this.trail);
    this.trailLine.visible  = this.visible && this.trail.length >= 2;
  },

  // ── Location detection ────────────────────────────────────────
  async _fetchLocation(lat, lon) {
    // First try Nominatim reverse geocode (gives country names)
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}&format=json&zoom=4`;
      const res = await fetch(url, { headers: { 'User-Agent': 'StarView/1.0' } });
      if (res.ok) {
        const d = await res.json();
        if (d.address) {
          const a = d.address;
          // Build readable name from most specific to least
          const name = a.country || a.state || a.county || d.display_name.split(',')[0];
          if (name && name.length > 1) {
            this.lastLocation = name;
            this._refreshLocationUI();
            return;
          }
        }
      }
    } catch (_) {}

    // Fallback: offline bounding-box lookup
    this.lastLocation = this._offlineLocation(lat, lon);
    this._refreshLocationUI();
  },

  _offlineLocation(lat, lon) {
    if (lat <= -60)                                              return 'Antarctica';
    if (lat >= 67 && lon >= -180 && lon <= -50)                 return 'Arctic — Canada / Alaska';
    if (lat >= 67)                                              return 'Arctic Ocean / Siberia';

    // Continental land masses (rough boxes)
    if (lat>=24&&lat<=72&&lon>=-168&&lon<=-52)                  return 'North America';
    if (lat>=7 &&lat< 24&&lon>=-118&&lon<=-77)                  return 'Central America / Mexico';
    if (lat>=-56&&lat<  7&&lon>=-82 &&lon<=-34)                 return 'South America';
    if (lat>=36&&lat<=72&&lon>= -10&&lon<= 40)                  return 'Europe';
    if (lat>=12&&lat< 36&&lon>= -18&&lon<= 60)                  return 'North Africa / Middle East';
    if (lat>=-35&&lat< 12&&lon>= -18&&lon<= 52)                 return 'Sub-Saharan Africa';
    if (lat>=5 &&lat<=77&&lon>= 40 &&lon<=180)                  return 'Asia';
    if (lat>=-10&&lat<  5&&lon>= 95 &&lon<=141)                 return 'Southeast Asia / Indonesia';
    if (lat>=-45&&lat<=-10&&lon>=112&&lon<=155)                 return 'Australia';
    if (lat>=-47&&lat<=-34&&lon>=166&&lon<=178)                 return 'New Zealand';

    // Oceans
    if (lon>=-80&&lon<=20 &&lat>=0 &&lat<=60)                   return 'North Atlantic Ocean';
    if (lon>=-60&&lon<=20 &&lat>=-60&&lat<0)                    return 'South Atlantic Ocean';
    if (lon>=-180&&lon<=-80&&lat>=0)                            return 'North Pacific Ocean';
    if (lon>=-180&&lon<=-70&&lat<0)                             return 'South Pacific Ocean';
    if (lon>=120&&lon<=180&&lat>=-50&&lat<0)                    return 'South Pacific Ocean';
    if (lon>=20 &&lon<=120&&lat>=-60&&lat<30)                   return 'Indian Ocean';
    if (lon>=40 &&lon<=80 &&lat>=0 &&lat<25)                    return 'Arabian Sea';
    if (lon>=80 &&lon<=100&&lat>=5 &&lat<22)                    return 'Bay of Bengal';
    return 'International Waters';
  },

  _refreshLocationUI() {
    const el = document.getElementById('iss-location-text');
    if (el) el.textContent = this.lastLocation;
    // Update right sidebar if ISS is currently shown
    const nameEl = document.getElementById('obj-name');
    if (nameEl && nameEl.textContent === 'ISS') {
      const locEl = document.getElementById('obj-iss-location');
      if (locEl) locEl.textContent = this.lastLocation;
    }
  },

  updateLabel() {
    if (!this.sprite.visible || !this.visible) { this.label.style.display = 'none'; return; }
    const v = this.sprite.position.clone().project(Sky.camera);
    if (v.z > 1) { this.label.style.display = 'none'; return; }
    const x = ((v.x + 1) / 2) * window.innerWidth;
    const y = ((-v.y + 1) / 2) * window.innerHeight;
    this.label.style.display = 'block';
    this.label.style.left = x + 'px';
    this.label.style.top  = y + 'px';
  },

  setVisible(v) {
    this.visible = v;
    this.sprite.visible    = v && (this.lastAlt !== null && this.lastAlt > -2);
    this.trailLine.visible = v && this.trail.length >= 2;
    if (!v) { this.label.style.display = 'none'; }
    if (this.hubbleSprite) this.hubbleSprite.visible = v && (this.hubbleLastAlt !== null && this.hubbleLastAlt > -2);
    if (!v && this.hubbleLabel) this.hubbleLabel.style.display = 'none';
    if (this.jwstSprite) this.jwstSprite.visible = v && (this.jwstLastAlt !== null && this.jwstLastAlt > -2);
    if (!v && this.jwstLabel) this.jwstLabel.style.display = 'none';
  },

  // ── Hubble Space Telescope ─────────────────────────────────────
  _buildHubbleSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 32, 32);
    ctx.strokeStyle = 'rgba(180,160,255,0.80)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(9,9);   ctx.lineTo(23,23); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(23,9);  ctx.lineTo(9,23);  ctx.stroke();

    this.hubbleSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      transparent:true, blending:THREE.AdditiveBlending, depthWrite:false
    }));
    this.hubbleSprite.scale.set(9, 9, 1);
    this.hubbleSprite.userData = { type:'satellite', name:'Hubble' };
    this.hubbleSprite.visible  = false;
    Sky.scene.add(this.hubbleSprite);

    this.hubbleLabel = document.createElement('div');
    this.hubbleLabel.className = 'sky-label';
    this.hubbleLabel.style.color = 'rgba(190,170,255,.90)';
    this.hubbleLabel.style.fontWeight = '600';
    this.hubbleLabel.textContent = '🔭 Hubble';
    Sky.appDiv.appendChild(this.hubbleLabel);
  },

  _hubbleSetStatus(text, color) {
    const el = document.getElementById('hubble-status-text');
    if (el) { el.textContent = text; el.style.color = color; }
  },

  // Hubble TLE fetch — tries multiple sources, TLE cached 24 h.
  async _loadHubbleTLE() {
    if (this.hubbleSatrec && Date.now() - this.hubbleTLEAge < 86400000) {
      this._propagateHubble(); return;
    }
    this._hubbleSetStatus('Locating…', '#b09eff');

    // 1. Try wheretheiss.at (live lat/lon — no TLE propagation needed)
    try {
      const res = await fetch('https://api.wheretheiss.at/v1/satellites/20580');
      if (res.ok) {
        const d = await res.json();
        if (d.latitude !== undefined && d.longitude !== undefined) {
          this._updateHubbleFromGeo(d.latitude, d.longitude, d.altitude);
          return;
        }
      }
    } catch (_) {}

    // 2. tle.ivanstanojevic.me — CORS-enabled TLE API, most reliable
    try {
      const res = await fetch('https://tle.ivanstanojevic.me/api/tle/20580');
      if (res.ok) {
        const d = await res.json();
        if (d.line1 && d.line2) {
          this.hubbleSatrec = satellite.twoline2satrec(d.line1.trim(), d.line2.trim());
          this.hubbleTLEAge = Date.now();
          this._propagateHubble();
          return;
        }
      }
    } catch (_) {}

    // 3. Celestrak GP catalog (fallback)
    for (const url of [
      'https://celestrak.org/satcat/gp.php?CATNR=20580&FORMAT=TLE',
      'https://celestrak.org/satcat/records.php?CATNR=20580&FORMAT=TLE',
    ]) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const text = await res.text();
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        for (let i = 0; i < lines.length - 1; i++) {
          if (lines[i].startsWith('1 ') && lines[i+1].startsWith('2 ')) {
            this.hubbleSatrec = satellite.twoline2satrec(lines[i], lines[i+1]);
            this.hubbleTLEAge = Date.now();
            this._propagateHubble();
            return;
          }
        }
      } catch (_) {}
    }
    this._hubbleSetStatus('Unavailable', '#ff6060');
  },

  // Called when wheretheiss.at returns lat/lon/alt directly (no TLE needed)
  _updateHubbleFromGeo(lat, lon, altKm) {
    const { alt, az } = this._computeAltAz(this.obsLat, this.obsLon, lat, lon, altKm);
    this.hubbleLastAlt = alt; this.hubbleLastAz = az;
    const above = alt > -2;
    const v = Astro.altAzToVec3(alt, az, 470);
    this.hubbleSprite.position.copy(v);
    this.hubbleSprite.visible = above && this.visible;
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    this._hubbleSetStatus(above ? `▲ Above (${alt.toFixed(1)}°)` : '▼ Below horizon',
                          above ? '#b09eff' : '#6a88b0');
    set('hubble-alt-text',    alt.toFixed(1)   + '°');
    set('hubble-az-text',     az.toFixed(1)    + '°');
    set('hubble-height-text', altKm ? altKm.toFixed(0) + ' km' : '—');
  },

  // SGP4 propagation — runs every 10 s from the cached satrec, no network needed.
  // If TLE is stale (>24 h) or missing, re-triggers _loadHubbleTLE.
  _propagateHubble() {
    if (!this.hubbleSatrec || Date.now() - this.hubbleTLEAge > 86400000) {
      this._loadHubbleTLE(); return;
    }
    if (typeof satellite === 'undefined') return;
    try {
      const now = new Date();
      const posVel = satellite.propagate(this.hubbleSatrec, now);
      if (!posVel.position) { this._hubbleSetStatus('Orbit error', '#ff9940'); return; }
      const gmst  = satellite.gstime(now);
      const geo   = satellite.eciToGeodetic(posVel.position, gmst);
      const lat   = satellite.degreesLat(geo.latitude);
      const lon   = satellite.degreesLong(geo.longitude);
      const altKm = geo.height;
      const { alt, az } = this._computeAltAz(this.obsLat, this.obsLon, lat, lon, altKm);
      this.hubbleLastAlt = alt; this.hubbleLastAz = az;
      const above = alt > -2;
      const v = Astro.altAzToVec3(alt, az, 470);
      this.hubbleSprite.position.copy(v);
      this.hubbleSprite.visible = above && this.visible;
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      this._hubbleSetStatus(above ? `▲ Above (${alt.toFixed(1)}°)` : '▼ Below horizon',
                            above ? '#b09eff' : '#6a88b0');
      set('hubble-alt-text',    alt.toFixed(1)   + '°');
      set('hubble-az-text',     az.toFixed(1)    + '°');
      set('hubble-height-text', altKm.toFixed(0) + ' km');
    } catch (e) {
      this._hubbleSetStatus('Unavailable', '#ff6060');
    }
  },

  updateHubbleLabel() {
    if (!this.hubbleSprite || !this.hubbleSprite.visible || !this.visible) {
      if (this.hubbleLabel) this.hubbleLabel.style.display = 'none';
      return;
    }
    const v = this.hubbleSprite.position.clone().project(Sky.camera);
    if (v.z > 1) { this.hubbleLabel.style.display = 'none'; return; }
    const x = ((v.x + 1) / 2) * window.innerWidth;
    const y = ((-v.y + 1) / 2) * window.innerHeight;
    this.hubbleLabel.style.display = 'block';
    this.hubbleLabel.style.left = x + 'px';
    this.hubbleLabel.style.top  = y + 'px';
  },

  // ── James Webb Space Telescope (L2 orbit) ────────────────────────
  _buildJWSTSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 32, 32);
    ctx.strokeStyle = 'rgba(255,215,70,0.85)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const a1 = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const a2 = a1 + Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(16 + Math.cos(a1) * 11, 16 + Math.sin(a1) * 11);
      ctx.lineTo(16 + Math.cos(a2) * 11, 16 + Math.sin(a2) * 11);
      ctx.stroke();
    }

    this.jwstSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.jwstSprite.scale.set(9, 9, 1);
    this.jwstSprite.userData = { type: 'satellite', name: 'JWST' };
    this.jwstSprite.visible  = false;
    Sky.scene.add(this.jwstSprite);

    this.jwstLabel = document.createElement('div');
    this.jwstLabel.className = 'sky-label';
    this.jwstLabel.style.color      = 'rgba(255,215,70,.92)';
    this.jwstLabel.style.fontWeight = '600';
    this.jwstLabel.textContent = '🔭 JWST';
    Sky.appDiv.appendChild(this.jwstLabel);
  },

  // JWST orbits the Sun-Earth L2 point ~1.5M km away.
  // For sky-position purposes the L2 direction is the anti-sun direction:
  //   jwst_alt = -sun_alt,  jwst_az = (sun_az + 180) % 360
  _updateJWST(date) {
    if (!this.jwstSprite) return;
    const sunR = Astro.getBodyAltAz('Sun', date);
    if (!sunR) return;
    const jwstAlt = -sunR.alt;
    const jwstAz  = (sunR.az + 180) % 360;
    this.jwstLastAlt = jwstAlt;
    this.jwstLastAz  = jwstAz;
    const above = jwstAlt > -2;
    const v = Astro.altAzToVec3(jwstAlt, jwstAz, 470);
    this.jwstSprite.position.copy(v);
    this.jwstSprite.userData.alt = jwstAlt;
    this.jwstSprite.userData.az  = jwstAz;
    this.jwstSprite.visible = above && this.visible;
    this._jwstSetStatus(
      above ? `▲ Above (${jwstAlt.toFixed(1)}°)` : '▼ Below horizon',
      above ? '#ffd040' : '#6a88b0'
    );
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('jwst-alt-text', jwstAlt.toFixed(1) + '°');
    set('jwst-az-text',  jwstAz.toFixed(1)  + '°');
  },

  _jwstSetStatus(text, color) {
    const el = document.getElementById('jwst-status-text');
    if (el) { el.textContent = text; el.style.color = color; }
  },

  updateJWSTLabel() {
    if (!this.jwstSprite || !this.jwstSprite.visible || !this.visible) {
      if (this.jwstLabel) this.jwstLabel.style.display = 'none';
      return;
    }
    const v = this.jwstSprite.position.clone().project(Sky.camera);
    if (v.z > 1) { this.jwstLabel.style.display = 'none'; return; }
    const x = ((v.x + 1) / 2) * window.innerWidth;
    const y = ((-v.y + 1) / 2) * window.innerHeight;
    this.jwstLabel.style.display = 'block';
    this.jwstLabel.style.left = x + 'px';
    this.jwstLabel.style.top  = y + 'px';
  },

  // ECEF → ENU → alt/az
  _computeAltAz(obsLat, obsLon, issLat, issLon, issAltKm) {
    const R=6371, rad=d=>d*Math.PI/180;
    const oLaR=rad(obsLat),oLoR=rad(obsLon);
    const iLaR=rad(issLat),iLoR=rad(issLon);
    const ri=R+issAltKm;
    const ox=R*Math.cos(oLaR)*Math.cos(oLoR), oy=R*Math.cos(oLaR)*Math.sin(oLoR), oz=R*Math.sin(oLaR);
    const ix=ri*Math.cos(iLaR)*Math.cos(iLoR), iy=ri*Math.cos(iLaR)*Math.sin(iLoR), iz=ri*Math.sin(iLaR);
    const dx=ix-ox,dy=iy-oy,dz=iz-oz;
    const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
    const eE=[-Math.sin(oLoR),Math.cos(oLoR),0];
    const eN=[-Math.sin(oLaR)*Math.cos(oLoR),-Math.sin(oLaR)*Math.sin(oLoR),Math.cos(oLaR)];
    const eU=[Math.cos(oLaR)*Math.cos(oLoR),Math.cos(oLaR)*Math.sin(oLoR),Math.sin(oLaR)];
    const E=eE[0]*dx+eE[1]*dy+eE[2]*dz;
    const N=eN[0]*dx+eN[1]*dy+eN[2]*dz;
    const U=eU[0]*dx+eU[1]*dy+eU[2]*dz;
    const alt=Math.atan2(U,Math.sqrt(E*E+N*N))*180/Math.PI;
    let az=Math.atan2(E,N)*180/Math.PI;
    if(az<0)az+=360;
    return{alt,az,dist};
  },

  _updateStatusUI(data) {
    const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
    const above = this.lastAlt !== null && this.lastAlt > 0;
    const statusEl = document.getElementById('iss-status-text');
    if (statusEl) {
      statusEl.textContent = above ? `▲ Above horizon (${this.lastAlt.toFixed(1)}°)` : '▼ Below horizon';
      statusEl.style.color = above ? '#50fa7b' : '#6a88b0';
    }
    set('iss-alt-text',    this.lastAlt  !== null ? this.lastAlt.toFixed(1) + '°' : '—');
    set('iss-az-text',     this.lastAz   !== null ? this.lastAz.toFixed(1)  + '°' : '—');
    set('iss-height-text', data.altitude ? data.altitude.toFixed(0) + ' km altitude' : '—');
    set('iss-speed-text',  data.velocity ? (data.velocity).toFixed(0) + ' km/h' : '—');
    set('iss-location-text', this.lastLocation);
    set('iss-visibility-text', data.visibility === 'daylight' ? '☀ Daylight side' : '🌑 Night side');
  },
};
