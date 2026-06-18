// Constellation line data
// Each entry: { name, lines: [[ra1,dec1, ra2,dec2], ...] }
// RA in decimal hours, Dec in degrees
window.CONSTELLATION_DATA = [
  {
    name: "Orion", abbr: "Ori",
    lines: [
      [5.919, 7.407,  5.419, 6.350],  // Betelgeuse–Bellatrix
      [5.919, 7.407,  5.796,-9.670],  // Betelgeuse–Saiph
      [5.419, 6.350,  5.533,-0.299],  // Bellatrix–Mintaka
      [5.533,-0.299,  5.604,-1.202],  // Mintaka–Alnilam (belt)
      [5.604,-1.202,  5.679,-1.943],  // Alnilam–Alnitak (belt)
      [5.679,-1.943,  5.242,-8.202],  // Alnitak–Rigel
      [5.242,-8.202,  5.796,-9.670],  // Rigel–Saiph
      [5.588, 9.934,  5.419, 6.350],  // Meissa–Bellatrix (head)
      [5.588, 9.934,  5.919, 7.407],  // Meissa–Betelgeuse
      [5.533,-0.299,  5.679,-1.943],  // Top belt to bottom (shortcut)
    ]
  },
  {
    name: "Ursa Major", abbr: "UMa",
    lines: [
      [11.062,61.751, 11.031,56.383], // Dubhe–Merak (pointer stars)
      [11.031,56.383, 11.897,53.694], // Merak–Phecda
      [11.897,53.694, 12.257,57.033], // Phecda–Megrez
      [12.257,57.033, 11.062,61.751], // Megrez–Dubhe
      [12.257,57.033, 12.900,55.960], // Megrez–Alioth (handle)
      [12.900,55.960, 13.399,54.925], // Alioth–Mizar
      [13.399,54.925, 13.792,49.313], // Mizar–Alkaid
    ]
  },
  {
    name: "Ursa Minor", abbr: "UMi",
    lines: [
      [2.530, 89.264, 15.734,77.795], // Polaris–Zeta
      [15.734,77.795, 16.769,82.037], // Zeta–Epsilon
      [16.769,82.037, 17.537,86.586], // Epsilon–Delta
      [17.537,86.586, 15.345,71.834], // Delta–Pherkad
      [15.345,71.834, 14.845,74.155], // Pherkad–Kochab
      [14.845,74.155, 2.530, 89.264], // Kochab–Polaris
    ]
  },
  {
    name: "Cassiopeia", abbr: "Cas",
    lines: [
      [0.153, 59.150, 0.675, 56.537], // Caph–Schedar
      [0.675, 56.537, 0.945, 60.717], // Schedar–Gamma Cas
      [0.945, 60.717, 1.430, 60.235], // Gamma–Ruchbah
      [1.430, 60.235, 1.907, 63.670], // Ruchbah–Segin
    ]
  },
  {
    name: "Scorpius", abbr: "Sco",
    lines: [
      [16.093,-19.461, 16.006,-22.622], // Graffias–Dschubba
      [16.006,-22.622, 16.351,-25.593], // Dschubba–Alniyat
      [16.351,-25.593, 16.490,-26.432], // Alniyat–Antares
      [16.490,-26.432, 16.597,-28.216], // Antares–Paikauhale
      [16.597,-28.216, 16.836,-34.293], // Paikauhale–Wei
      [16.836,-34.293, 17.172,-37.104], // Wei–Shaula
      [17.172,-37.104, 17.531,-37.296], // Shaula–Lesath
      [17.531,-37.296, 17.622,-42.998], // Lesath–Sargas (tail)
    ]
  },
  {
    name: "Leo", abbr: "Leo",
    lines: [
      [10.140,11.967, 10.333,19.841],  // Regulus–Algieba
      [10.333,19.841, 10.167,23.417],  // Algieba–Adhafera (sickle)
      [10.167,23.417, 9.764, 26.007],  // Adhafera–Eta Leo
      [10.140,11.967, 11.235,20.524],  // Regulus–Zosma
      [11.235,20.524, 11.818,14.572],  // Zosma–Denebola
      [11.818,14.572, 11.235,20.524],  // Triangle body
      [11.235,20.524, 10.333,19.841],
    ]
  },
  {
    name: "Gemini", abbr: "Gem",
    lines: [
      [7.577, 31.888, 7.335, 21.982],  // Castor–Wasat
      [7.755, 28.026, 6.629, 16.399],  // Pollux–Alhena
      [7.577, 31.888, 6.383, 22.514],  // Castor–Tejat
      [6.383, 22.514, 6.247, 22.508],  // Tejat–Propus
      [7.755, 28.026, 7.335, 21.982],  // Pollux–Wasat
      [7.335, 21.982, 6.629, 16.399],  // Wasat–Alhena
    ]
  },
  {
    name: "Taurus", abbr: "Tau",
    lines: [
      [4.599, 16.509, 3.791, 24.105],  // Aldebaran–Alcyone (Pleiades direction)
      [4.599, 16.509, 5.438, 28.608],  // Aldebaran–Alnath
      [4.599, 16.509, 5.627, 21.143],  // Aldebaran–Tianguan
      [5.438, 28.608, 5.627, 21.143],  // Alnath–Tianguan (tips of horns)
    ]
  },
  {
    name: "Cygnus", abbr: "Cyg",
    lines: [
      [20.690,45.280, 20.370,40.257],  // Deneb–Sadr (top of cross)
      [20.370,40.257, 19.512,27.960],  // Sadr–Albireo (bottom of cross)
      [20.770,33.970, 20.370,40.257],  // Gienah–Sadr (left wing)
      [20.370,40.257, 19.749,45.130],  // Sadr–Delta Cyg (right wing)
    ]
  },
  {
    name: "Lyra", abbr: "Lyr",
    lines: [
      [18.616,38.784, 18.835,33.363],  // Vega–Sheliak
      [18.616,38.784, 18.982,32.690],  // Vega–Sulafat
      [18.835,33.363, 18.982,32.690],  // Sheliak–Sulafat (base of parallelogram)
    ]
  },
  {
    name: "Aquila", abbr: "Aql",
    lines: [
      [19.846, 8.868, 19.771,10.613],  // Altair–Tarazed
      [19.846, 8.868, 19.090,13.863],  // Altair–Okab
    ]
  },
  {
    name: "Perseus", abbr: "Per",
    lines: [
      [3.405, 49.861, 3.136, 40.956],  // Mirfak–Algol
      [3.405, 49.861, 3.902, 31.883],  // Mirfak–Atik
      [3.902, 31.883, 3.136, 40.956],  // Atik–Algol
      [3.136, 40.956, 2.844, 55.895],  // Algol–Miram
      [3.158, 44.857, 3.405, 49.861],  // Misam–Mirfak
    ]
  },
  {
    name: "Andromeda", abbr: "And",
    lines: [
      [0.140, 29.090, 1.162, 35.621],  // Alpheratz–Mirach
      [1.162, 35.621, 2.065, 42.330],  // Mirach–Almach
      [0.140, 29.090, 0.655, 30.861],  // Alpheratz–Delta And
    ]
  },
  {
    name: "Boötes", abbr: "Boo",
    lines: [
      [14.261,19.183, 14.750,27.074],  // Arcturus–Izar
      [14.261,19.183, 13.912,18.398],  // Arcturus–Muphrid
      [14.750,27.074, 14.534,38.308],  // Izar–Seginus
      [14.534,38.308, 15.033,40.390],  // Seginus–Nekkar
    ]
  },
  {
    name: "Hercules", abbr: "Her",
    lines: [
      [16.503,21.490, 17.251,24.839],  // Kornephoros–Sarin
      [17.251,24.839, 17.250,36.809],  // Sarin–Marfak
      [17.250,36.809, 16.503,21.490],  // Square keystone
      [17.244,14.390, 16.503,21.490],  // Rasalgethi–Kornephoros
    ]
  },
  {
    name: "Sagittarius", abbr: "Sgr",
    lines: [
      [18.402,-34.385, 18.350,-29.828], // Kaus Australis–Kaus Media
      [18.350,-29.828, 18.466,-25.422], // Kaus Media–Kaus Borealis
      [18.466,-25.422, 18.921,-26.297], // Kaus Borealis–Nunki
      [18.402,-34.385, 19.044,-29.880], // Kaus Australis–Ascella
      [19.044,-29.880, 18.921,-26.297], // Ascella–Nunki
    ]
  },
  {
    name: "Virgo", abbr: "Vir",
    lines: [
      [13.420,-11.161, 12.694,-1.450],  // Spica–Porrima
      [12.694,-1.450,  13.036,10.959],  // Porrima–Vindemiatrix
    ]
  },
  {
    name: "Canis Major", abbr: "CMa",
    lines: [
      [6.753,-16.716,  6.378,-17.956],  // Sirius–Mirzam
      [6.753,-16.716,  6.977,-28.972],  // Sirius–Adhara
      [6.977,-28.972,  7.140,-26.393],  // Adhara–Wezen
      [7.140,-26.393,  7.401,-29.303],  // Wezen–Aludra
    ]
  },
  {
    name: "Canis Minor", abbr: "CMi",
    lines: [
      [7.655, 5.225,  7.452, 8.289],   // Procyon–Gomeisa
    ]
  },
  {
    name: "Crux", abbr: "Cru",
    lines: [
      [12.443,-63.099, 12.519,-57.113], // Acrux–Gacrux (vertical)
      [12.795,-59.689, 12.353,-58.749], // Mimosa–Delta Cru (horizontal)
    ]
  },
  {
    name: "Centaurus", abbr: "Cen",
    lines: [
      [14.660,-60.834, 14.064,-60.373], // Rigil Kentaurus–Hadar
      [14.064,-60.373, 14.111,-36.370], // Hadar–Menkent
      [14.111,-36.370, 14.592,-42.158], // Menkent–Eta Cen
      [14.592,-42.158, 14.660,-60.834], // Eta Cen–Rigil Kentaurus
    ]
  },
  {
    name: "Draco", abbr: "Dra",
    lines: [
      [17.944,51.489, 17.507,52.301],   // Eltanin–Rastaban
      [17.507,52.301, 16.400,61.514],   // Rastaban–Aldibain
      [16.400,61.514, 14.066,64.376],   // Aldibain–Thuban
    ]
  },
  {
    name: "Corona Borealis", abbr: "CrB",
    lines: [
      [15.578,26.715, 15.464,29.106],   // Alphecca–Nusakan (crown arc)
    ]
  },
  {
    name: "Aquarius", abbr: "Aqr",
    lines: [
      [22.097,-0.320,  21.526,-5.571],  // Sadalmelik–Sadalsuud
      [21.526,-5.571,  22.912,-15.821], // Sadalsuud–Skat
    ]
  },
  {
    name: "Pegasus", abbr: "Peg",
    lines: [
      [0.140, 29.090, 23.063, 28.083],  // Alpheratz–Scheat (Great Square)
      [23.063,28.083, 23.079, 15.205],  // Scheat–Markab
      [23.079,15.205,  0.221, 15.183],  // Markab–Algenib
      [0.221, 15.183,  0.140, 29.090],  // Algenib–Alpheratz
      [21.736, 9.875, 23.063, 28.083],  // Enif–Scheat
    ]
  },
  {
    name: "Eridanus", abbr: "Eri",
    lines: [
      [5.130, -5.086,  3.967,-13.509],  // Cursa–Zaurak
      [3.967,-13.509,  2.971,-40.305],  // Zaurak–Acamar
      [2.971,-40.305,  1.629,-57.237],  // Acamar–Achernar
    ]
  },
];
