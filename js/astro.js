// Astronomy calculations using astronomy-engine (MIT, no API key)
// Exposes global Astro object used by sky.js, ui.js, app.js

const Astro = {
  observer: null,

  lat: 0,
  lon: 0,

  init(lat, lon) {
    this.lat = lat;
    this.lon = lon;
    this.observer = new Astronomy.Observer(lat, lon, 0);
  },

  // Alt/Az for any solar system body ('Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune')
  getBodyAltAz(bodyName, date) {
    if (!this.observer) return null;
    try {
      const equ = Astronomy.Equator(bodyName, date, this.observer, true, true);
      const hor = Astronomy.Horizon(date, this.observer, equ.ra, equ.dec, 'normal');
      return { alt: hor.altitude, az: hor.azimuth };
    } catch (e) { return null; }
  },

  // Alt/Az for a fixed star given catalog RA (decimal hours) and Dec (degrees)
  getStarAltAz(ra_h, dec_d, date) {
    if (!this.observer) return null;
    try {
      const hor = Astronomy.Horizon(date, this.observer, ra_h, dec_d, 'normal');
      return { alt: hor.altitude, az: hor.azimuth };
    } catch (e) { return null; }
  },

  // Convert altitude/azimuth to a 3D position on a sphere of radius r
  // North = -Z, East = +X, Up = +Y
  altAzToVec3(alt_deg, az_deg, r) {
    const alt = alt_deg * Math.PI / 180;
    const az  = az_deg  * Math.PI / 180;
    return new THREE.Vector3(
       r * Math.cos(alt) * Math.sin(az),
       r * Math.sin(alt),
      -r * Math.cos(alt) * Math.cos(az)
    );
  },

  // Moon phase angle 0–360 (0=new, 180=full)
  getMoonPhase(date) {
    try { return Astronomy.MoonPhase(date); } catch (e) { return 0; }
  },

  // Moon illumination fraction 0–1
  getMoonIllumination(date) {
    try {
      const illum = Astronomy.Illumination('Moon', date);
      return illum.phase_fraction;
    } catch (e) { return 0; }
  },

  // Rise, set, transit times for a body on the given date
  getRiseSet(bodyName, date) {
    if (!this.observer) return {};
    try {
      const rise    = Astronomy.SearchRiseSet(bodyName, this.observer, +1, date, 2);
      const set     = Astronomy.SearchRiseSet(bodyName, this.observer, -1, date, 2);
      const transit = Astronomy.SearchHourAngle(bodyName, this.observer, 0, date);
      return {
        rise:    rise    ? rise.date              : null,
        set:     set     ? set.date               : null,
        transit: transit ? transit.time.date      : null,
      };
    } catch (e) { return {}; }
  },

  // Next full moon and new moon dates from now
  getNextMoonPhases(date) {
    try {
      const nextFull = Astronomy.SearchMoonPhase(180, date, 40);
      const nextNew  = Astronomy.SearchMoonPhase(0,   date, 40);
      return {
        nextFull: nextFull ? nextFull.date : null,
        nextNew:  nextNew  ? nextNew.date  : null,
      };
    } catch (e) { return {}; }
  },

  // Distance string for a body
  getDistance(bodyName, date) {
    try {
      const illum = Astronomy.Illumination(bodyName, date);
      if (bodyName === 'Moon') {
        return (illum.geo_dist * 384400).toFixed(0).toLocaleString() + ' km';
      }
      return illum.geo_dist.toFixed(3) + ' AU (' +
             (illum.geo_dist * 149597870.7).toFixed(0).toLocaleString() + ' km)';
    } catch (e) { return '—'; }
  },

  // B-V color index → [r, g, b] 0–1 (saturated for vivid star colors)
  bvToRGB(bv) {
    if (bv === undefined || bv === null) return [1, 1, 1];
    if (bv < -0.30) return [0.52, 0.65, 1.00];  // hot O/B — vivid blue
    if (bv < -0.02) return [0.62, 0.74, 1.00];  // B — blue-white
    if (bv <  0.15) return [0.78, 0.88, 1.00];  // A — white-blue
    if (bv <  0.30) return [0.97, 0.97, 0.95];  // F — pure white
    if (bv <  0.58) return [1.00, 0.93, 0.72];  // G (Sun-like) — warm yellow
    if (bv <  0.81) return [1.00, 0.82, 0.45];  // K — deep orange
    if (bv <  1.40) return [1.00, 0.65, 0.28];  // M — vivid orange-red
    return [1.00, 0.42, 0.18];                   // late M — deep red giant
  },

  // Moon phase name + emoji from angle
  getMoonPhaseName(angle) {
    if (angle <  22.5 || angle >= 337.5) return { name: 'New Moon',        icon: '🌑' };
    if (angle <  67.5)                   return { name: 'Waxing Crescent',  icon: '🌒' };
    if (angle < 112.5)                   return { name: 'First Quarter',    icon: '🌓' };
    if (angle < 157.5)                   return { name: 'Waxing Gibbous',   icon: '🌔' };
    if (angle < 202.5)                   return { name: 'Full Moon',        icon: '🌕' };
    if (angle < 247.5)                   return { name: 'Waning Gibbous',   icon: '🌖' };
    if (angle < 292.5)                   return { name: 'Last Quarter',     icon: '🌗' };
    return                                      { name: 'Waning Crescent',  icon: '🌘' };
  },

  formatTime(date) {
    if (!date) return '—';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  },

  formatDate(date) {
    if (!date) return '—';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  },
};
