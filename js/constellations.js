// Constellation line and label rendering
// Reads from window.CONSTELLATION_DATA, uses Sky.scene and Astro

const CONSTELLATION_BASE_OPACITY = 0.45;

const Constellations = {
  groups: [],       // { name, lineObj, labelEl }
  visible: true,
  labelsVisible: true,
  _dayFactor: 0,

  build(date) {
    // Remove any existing
    this.groups.forEach(g => {
      Sky.scene.remove(g.lineObj);
      if (g.labelEl) g.labelEl.remove();
    });
    this.groups = [];

    const mat = new THREE.LineBasicMaterial({
      color: 0x2255aa, transparent: true, opacity: CONSTELLATION_BASE_OPACITY * (1 - this._dayFactor),
      blending: THREE.AdditiveBlending, depthWrite: false
    });

    CONSTELLATION_DATA.forEach(con => {
      const points = [];
      // Each line segment: [ra1,dec1, ra2,dec2]
      con.lines.forEach(seg => {
        const [ra1, dec1, ra2, dec2] = seg;
        const r1 = Astro.getStarAltAz(ra1, dec1, date);
        const r2 = Astro.getStarAltAz(ra2, dec2, date);
        if (!r1 || !r2) return;
        // Draw line even if partly below horizon; horizon disc hides below-ground portion
        points.push(Astro.altAzToVec3(r1.alt, r1.az, 480));
        points.push(Astro.altAzToVec3(r2.alt, r2.az, 480));
      });

      if (points.length === 0) return;

      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const lineSegs = new THREE.LineSegments(geo, mat.clone());
      lineSegs.visible = this.visible;
      Sky.scene.add(lineSegs);

      // Centroid for label: average all points
      const centroid = new THREE.Vector3();
      points.forEach(p => centroid.add(p));
      centroid.divideScalar(points.length);

      const labelEl = document.createElement('div');
      labelEl.className = 'sky-label constellation';
      labelEl.textContent = con.name.toUpperCase();
      Sky.appDiv.appendChild(labelEl);

      this.groups.push({ name: con.name, lineObj: lineSegs, labelEl, centroid });
    });
  },

  // Call once per minute to reposition lines as sky rotates
  update(date) {
    CONSTELLATION_DATA.forEach((con) => {
      const g = this.groups.find(x => x.name === con.name);
      if (!g) return;
      const points = [];
      const centroid = new THREE.Vector3();

      con.lines.forEach(seg => {
        const [ra1, dec1, ra2, dec2] = seg;
        const r1 = Astro.getStarAltAz(ra1, dec1, date);
        const r2 = Astro.getStarAltAz(ra2, dec2, date);
        if (!r1 || !r2) return;
        const v1 = Astro.altAzToVec3(r1.alt, r1.az, 480);
        const v2 = Astro.altAzToVec3(r2.alt, r2.az, 480);
        points.push(v1, v2);
        centroid.add(v1).add(v2);
      });

      if (points.length > 0) {
        const posArr = new Float32Array(points.length * 3);
        points.forEach((p, i) => { posArr[i*3]=p.x; posArr[i*3+1]=p.y; posArr[i*3+2]=p.z; });
        g.lineObj.geometry.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        g.lineObj.geometry.attributes.position.needsUpdate = true;
        centroid.divideScalar(points.length);
        g.centroid = centroid;
      }
    });
  },

  updateLabels() {
    this.groups.forEach(g => {
      const show = this.visible && this.labelsVisible && g.centroid;
      if (!show) { g.labelEl.style.display = 'none'; return; }
      const v = g.centroid.clone().project(Sky.camera);
      if (v.z > 1) { g.labelEl.style.display = 'none'; return; }
      const x = ((v.x + 1) / 2) * window.innerWidth;
      const y = ((-v.y + 1) / 2) * window.innerHeight;
      // Only show if centroid is above horizon (y > 0 in world → projected y varies)
      if (g.centroid.y < -5) { g.labelEl.style.display = 'none'; return; }
      g.labelEl.style.display = 'block';
      g.labelEl.style.left = x + 'px';
      g.labelEl.style.top  = y + 'px';
    });
  },

  setDayFactor(f) {
    this._dayFactor = f;
    this.groups.forEach(g => {
      g.lineObj.material.opacity = CONSTELLATION_BASE_OPACITY * (1 - f);
    });
  },

  setVisible(v) {
    this.visible = v;
    this.groups.forEach(g => {
      g.lineObj.visible = v;
      if (!v) g.labelEl.style.display = 'none';
    });
  },

  setLabelsVisible(v) {
    this.labelsVisible = v;
  },
};
