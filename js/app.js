// StarView — bootstrap and main animation loop

(function () {
  'use strict';

  let observer = null;
  let lastStarUpdate           = 0;
  let lastPlanetUpdate         = 0;
  let lastMoonInfoUpdate       = 0;
  let lastTrajectoryUpdate     = 0;

  // ── ZIP entry ──────────────────────────────────────────────────
  const zipInput    = document.getElementById('zip-input');
  const zipSubmit   = document.getElementById('zip-submit');
  const zipError    = document.getElementById('zip-error');
  const zipLoadingEl = document.getElementById('zip-loading');

  zipInput.addEventListener('keydown', e => { if (e.key === 'Enter') zipSubmit.click(); });
  zipInput.addEventListener('input',   () => {
    zipInput.value = zipInput.value.replace(/[^0-9]/g, '');
    zipError.textContent = '';
  });

  zipSubmit.addEventListener('click', async () => {
    const zip = zipInput.value.trim();
    if (!/^\d{5}$/.test(zip)) {
      zipError.textContent = 'Please enter a valid 5-digit US ZIP code.';
      return;
    }
    zipSubmit.disabled = true;
    zipError.textContent = '';
    zipLoadingEl.classList.remove('hidden');

    let loc = null;
    try {
      loc = await geocodeZip(zip);
    } catch (e) {
      zipError.textContent = 'Network error — check your internet connection.';
      zipSubmit.disabled = false;
      zipLoadingEl.classList.add('hidden');
      return;
    }

    if (!loc) {
      zipError.textContent = 'ZIP code not found. Try a nearby ZIP code.';
      zipSubmit.disabled = false;
      zipLoadingEl.classList.add('hidden');
      return;
    }

    observer = loc;

    // Geocoding succeeded — now launch. Any errors here are app bugs, not user errors.
    try {
      launchApp();
    } catch (e) {
      console.error('StarView launch error:', e);
      zipError.textContent = 'App failed to start: ' + e.message;
      zipSubmit.disabled = false;
      zipLoadingEl.classList.add('hidden');
      document.getElementById('app').classList.add('hidden');
      document.getElementById('loading-screen').classList.remove('fade-out', 'hidden');
    }
  });

  // Primary: zippopotam.us — dedicated US ZIP API, permissive CORS
  // Fallback: Nominatim OpenStreetMap
  async function geocodeZip(zip) {
    // Try zippopotam.us first
    try {
      const res = await fetch(`https://api.zippopotam.us/us/${zip}`);
      if (res.ok) {
        const d = await res.json();
        if (d.places && d.places.length > 0) {
          const p = d.places[0];
          return {
            lat: parseFloat(p.latitude),
            lon: parseFloat(p.longitude),
            locationName: `${p['place name']}, ${p['state abbreviation']}`
          };
        }
      }
    } catch (_) { /* fall through to nominatim */ }

    // Fallback: Nominatim
    const url = `https://nominatim.openstreetmap.org/search?postalcode=${zip}&countrycodes=us&format=json&limit=1`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en', 'User-Agent': 'StarView/1.0 (astronomy viewer)' }
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.length) return null;
    return {
      lat: parseFloat(data[0].lat),
      lon: parseFloat(data[0].lon),
      locationName: data[0].display_name.split(',').slice(0, 2).join(',').trim()
    };
  }

  // ── App launch ─────────────────────────────────────────────────
  function launchApp() {
    const loadingScreen = document.getElementById('loading-screen');
    const appEl  = document.getElementById('app');
    const canvas = document.getElementById('sky-canvas');

    // Fade out loading screen
    loadingScreen.classList.add('fade-out');
    setTimeout(() => loadingScreen.classList.add('hidden'), 800);
    appEl.classList.remove('hidden');

    // Init astronomy
    Astro.init(observer.lat, observer.lon);

    // Init Three.js sky
    Sky.init(canvas, appEl);

    // Wire up click handler
    Sky.onObjectClick = data => {
      if (data) UI.showObjectDetail(data);
      else       UI.clearObjectDetail();
    };

    // Init UI
    UI.init();
    UI.setObserverInfo(observer.locationName, observer.lat, observer.lon);

    const now = new Date();

    // Compute initial positions
    Sky.updateStars(now);
    Sky.updateMilkyWay(now);   // also calls updateMilkyWayGlow + updateBackgroundStars
    Sky.updatePlanets(now);
    Sky.updateMoon(now);
    Sky.updateSun(now);

    // Build constellation lines
    Constellations.build(now);

    // Init ISS tracker
    ISS.init(observer.lat, observer.lon);

    // Init Deep Sky Objects
    DSO.init(appEl);
    DSO.update(now);

    // Day/night atmosphere (depends on Sun altitude + DSO/constellations existing)
    Sky.updateAtmosphere(now);

    // Populate left sidebar
    UI.updateMoonInfo(now);
    UI.updatePlanetList(now);
    UI.updateClock();

    // Hide controls hint after 8 seconds
    setTimeout(() => {
      const hint = document.getElementById('controls-hint');
      if (hint) { hint.style.transition = 'opacity 1.5s'; hint.style.opacity = '0'; }
    }, 8000);

    // Seed update timestamps so first frame doesn't re-update immediately
    lastStarUpdate   = now.getTime();
    lastPlanetUpdate = now.getTime();
    lastMoonInfoUpdate = now.getTime();

    animate();
  }

  // ── Animation loop ─────────────────────────────────────────────
  function animate() {
    requestAnimationFrame(animate);
    const now = new Date();
    const ts  = now.getTime();

    // Clock — every frame
    UI.updateClock();

    // Stars + constellations + Milky Way + DSO — every 60s
    if (ts - lastStarUpdate > 60000) {
      Sky.updateStars(now);
      Sky.updateMilkyWay(now);
      Constellations.update(now);
      DSO.update(now);
      lastStarUpdate = ts;
    }

    // Planets + Moon + Sun — every 30s
    if (ts - lastPlanetUpdate > 30000) {
      Sky.updatePlanets(now);
      Sky.updateMoon(now);
      Sky.updateSun(now);
      Sky.updateAtmosphere(now);
      lastPlanetUpdate = ts;
    }

    // Sidebar moon/planet info — every 5 min
    if (ts - lastMoonInfoUpdate > 300000) {
      UI.updateMoonInfo(now);
      UI.updatePlanetList(now);
      lastMoonInfoUpdate = ts;
    }

    // Trajectory paths — every 5 min while enabled
    if (Sky.showTrajectories && ts - lastTrajectoryUpdate > 300000) {
      Sky.updateTrajectories(now);
      lastTrajectoryUpdate = ts;
    }

    // Labels and compass — every frame (camera may be moving)
    Sky.updateAllLabels();
    Constellations.updateLabels();
    ISS.updateLabel();
    ISS.updateHubbleLabel();
    ISS.updateJWSTLabel();
    DSO.updateLabels();
    UI.updateCardinalLabels();

    Sky.render();
  }

})();
