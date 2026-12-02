// Modelos 3D de los dientes: corona y raíces con forma anatómica, estado de cada cara,
// corona protésica, implante, endodoncia, diente ausente y encía.
import * as THREE from 'three';
import { CARAS, datosDiente } from './anatomia.js';
import { COLORES, COLOR_RAIZ, colorCondicion } from './condiciones.js';
import { spriteX } from './sprites.js';

const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = (a, b, x) => { const t = limitar((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- Geometría ----------
// Superficie cerrada de polo a polo, con vértices compartidos para que las normales queden suaves.
// punto(v, u): v va de 0 (abajo) a 1 (arriba) y u da la vuelta (0 a 2π).
function superficieCerrada(anillos, segmentos, punto) {
  const posiciones = [...punto(0, 0)];
  for (let i = 1; i < anillos; i++) {
    for (let j = 0; j < segmentos; j++) posiciones.push(...punto(i / anillos, (j / segmentos) * Math.PI * 2));
  }
  posiciones.push(...punto(1, 0));
  const tope = posiciones.length / 3 - 1;
  const vertice = (i, j) => 1 + (i - 1) * segmentos + (j % segmentos);
  const indices = [];
  for (let j = 0; j < segmentos; j++) indices.push(0, vertice(1, j), vertice(1, j + 1));
  for (let i = 1; i < anillos - 1; i++) {
    for (let j = 0; j < segmentos; j++) {
      const a = vertice(i, j), b = vertice(i, j + 1), c = vertice(i + 1, j), d = vertice(i + 1, j + 1);
      indices.push(a, d, b, a, c, d);
    }
  }
  for (let j = 0; j < segmentos; j++) indices.push(vertice(anillos - 1, j), tope, vertice(anillos - 1, j + 1));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Ancho de la corona según la altura t (0 cuello, 1 borde oclusal): [mesiodistal, vestíbulo-lingual]
function perfilCorona(tipo, t) {
  const panza = t < 0.45 ? 0.8 + 0.2 * Math.sin((t / 0.45) * Math.PI / 2) : 1 - 0.12 * ((t - 0.45) / 0.55) ** 2;
  if (tipo === 'incisivo') return [0.74 + 0.26 * Math.min(1, t * 1.5), Math.max(0.2, 1 - 0.8 * t ** 1.5)];
  if (tipo === 'canino') return [panza, Math.max(0.3, 1 - 0.62 * t ** 1.6)];
  return [panza, panza];
}

// Cúspides y surcos de la cara oclusal; X y Z van de -1 a 1 sobre la corona
function relieve(tipo, X, Z, h) {
  const g = (x0, z0, s) => Math.exp(-((X - x0) ** 2 + (Z - z0) ** 2) / s);
  if (tipo === 'molar') {
    return h * (0.14 * (g(0.42, 0.42, 0.11) + g(-0.42, 0.42, 0.11) + g(0.42, -0.42, 0.11) + g(-0.42, -0.42, 0.11))
      - 0.07 * Math.exp(-Z * Z / 0.02) - 0.05 * Math.exp(-X * X / 0.02) - 0.05);
  }
  if (tipo === 'premolar') return h * (0.17 * g(0, 0.45, 0.16) + 0.11 * g(0, -0.45, 0.16) - 0.07 * Math.exp(-Z * Z / 0.02) - 0.05);
  if (tipo === 'canino') return h * (0.22 * Math.max(0, 1 - Math.abs(X)) ** 1.4 - 0.04);
  return -h * 0.05 * X * X;   // incisivo: borde casi recto
}

function construirCorona(m) {
  const alturas = [];   // altura relativa de cada vértice (0 cuello, 1 oclusal)
  const exponente = m.tipo === 'molar' ? 3 : m.tipo === 'premolar' ? 2.6 : 2.2;
  const geo = superficieCerrada(40, 56, (v, u) => {
    const th = v * Math.PI, sy = -Math.cos(th), sr = Math.sin(th);
    const t = (Math.sign(sy) * Math.abs(sy) ** 0.55 + 1) / 2;       // lados casi rectos y techo plano
    const r = sr ** 0.45;
    const cu = Math.cos(u), su = Math.sin(u);
    const k = (Math.abs(cu) ** exponente + Math.abs(su) ** exponente) ** (-1 / exponente);
    const X = r * k * cu, Z = r * k * su;
    const [fa, fb] = perfilCorona(m.tipo, t);
    alturas.push(t);
    return [(m.md / 2) * fa * X, m.h * t + relieve(m.tipo, X, Z, m.h) * suave(0.6, 1, t), (m.vl / 2) * fb * Z];
  });

  // Cada vértice pertenece a una cara según hacia dónde mira (O, M, D, V, L)
  const n = geo.attributes.position.count;
  const nor = geo.attributes.normal.array;
  const ejes = { O: [0, 1, 0], M: [m.signoMesial, 0, 0], D: [-m.signoMesial, 0, 0], V: [0, 0, 1], L: [0, 0, -1] };
  const pertenencia = Object.fromEntries(CARAS.map((c) => [c, new Float32Array(n)]));
  const cara = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const nx = nor[3 * i], ny = nor[3 * i + 1], nz = nor[3 * i + 2];
    let mejor = 0, mejorValor = -Infinity;
    CARAS.forEach((c, k) => {
      const [ex, ey, ez] = ejes[c];
      let d = nx * ex + ny * ey + nz * ez;
      if (c === 'O' && m.anterior && alturas[i] > 0.93) d += 0.6;   // el borde incisal cuenta como cara oclusal
      if (d > mejorValor) { mejorValor = d; mejor = k; }
      pertenencia[c][i] = c === 'O'
        ? Math.max(suave(0.35, 0.8, d), m.anterior ? suave(0.9, 0.98, alturas[i]) : 0)
        : suave(0.3, 0.75, d) * (m.anterior ? 1 - suave(0.92, 0.99, alturas[i]) : 1);
    });
    cara[i] = mejor;
  }
  geo.setAttribute('cara', new THREE.BufferAttribute(cara, 1));
  return { geo, alturas, pertenencia, ejes };
}

// Raíces: una para anteriores y premolares, dos para molares inferiores (y el primer premolar superior), tres para molares superiores
function definirRaices(m) {
  const { md, vl } = m;
  const tope = 0.12 * m.h;   // las raíces nacen dentro de la corona para que no se vea la unión
  const R = (x0, z0, x1, z1, ax, az, largo) => ({ x0, z0, x1, z1, ax, az, largo, tope });
  if (m.raices === 1) return [R(0, 0, 0, 0, md * 0.34, vl * 0.38, m.raiz)];
  if (m.raices === 2 && m.tipo === 'molar') {
    return [R(md * 0.15, 0, md * 0.3, 0, md * 0.2, vl * 0.36, m.raiz), R(-md * 0.15, 0, -md * 0.3, 0, md * 0.19, vl * 0.35, m.raiz * 0.94)];
  }
  if (m.raices === 2) return [R(0, vl * 0.13, 0, vl * 0.22, md * 0.3, vl * 0.2, m.raiz), R(0, -vl * 0.13, 0, -vl * 0.22, md * 0.28, vl * 0.2, m.raiz * 0.95)];
  return [   // mesiovestibular, distovestibular y palatina
    R(md * 0.17, vl * 0.12, md * 0.3, vl * 0.28, md * 0.18, vl * 0.18, m.raiz * 0.95),
    R(-md * 0.17, vl * 0.12, -md * 0.28, vl * 0.26, md * 0.17, vl * 0.17, m.raiz * 0.88),
    R(0, -vl * 0.15, 0, -vl * 0.34, md * 0.21, vl * 0.21, m.raiz),
  ];
}

// Centro de la raíz a una profundidad p (0 = donde nace, 1 = ápice)
function centroRaiz(r, p) {
  const e = p ** 0.9;
  return [r.x0 + (r.x1 - r.x0) * e, r.tope - p * (r.tope + r.largo), r.z0 + (r.z1 - r.z0) * e];
}

function geometriaRaiz(r) {
  return superficieCerrada(26, 22, (v, u) => {
    const th = v * Math.PI, sy = -Math.cos(th), sr = Math.sin(th);
    const p = 1 - (Math.sign(sy) * Math.abs(sy) ** 0.7 + 1) / 2;
    const [cx, cy, cz] = centroRaiz(r, p);
    const ancho = (0.22 + 0.78 * (1 - p) ** 0.7) * sr ** 0.5;
    return [cx + r.ax * ancho * Math.cos(u), cy, cz + r.az * ancho * Math.sin(u)];
  });
}

// Tornillo de implante con roscas, cuello y pilar
function geometriaImplante(m) {
  const largo = m.raiz * 0.85, r = Math.min(m.md, m.vl) * 0.22;
  const vueltas = Math.max(6, Math.round(largo / 0.09));
  const puntos = [new THREE.Vector2(0, -largo - 0.03)];
  for (let i = 0; i <= vueltas; i++) {
    const y = -largo + (i / vueltas) * largo;
    const cono = 0.55 + 0.45 * Math.min(1, (y + largo) / (largo * 0.35));   // punta cónica
    puntos.push(new THREE.Vector2(r * cono * 0.78, y));
    if (i < vueltas) puntos.push(new THREE.Vector2(r * cono, y + (largo / vueltas) * 0.5));
  }
  puntos.push(new THREE.Vector2(r * 1.02, 0.03), new THREE.Vector2(r * 0.62, 0.07),
    new THREE.Vector2(r * 0.55, 0.38 * m.h), new THREE.Vector2(0, 0.38 * m.h));
  return new THREE.LatheGeometry(puntos, 40);
}

// Conductos obturados (endodoncia): cámara pulpar + un conducto por raíz
function geometriasConductos(m, raices) {
  const geos = raices.map((r) => {
    const puntos = [new THREE.Vector3(0, 0.42 * m.h, 0)];
    for (let i = 0; i <= 10; i++) puntos.push(new THREE.Vector3(...centroRaiz(r, (i / 10) * 0.93)));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos), 40, Math.min(m.md, m.vl) * 0.035, 8, false);
  });
  const camara = new THREE.SphereGeometry(1, 20, 14);
  camara.scale(m.md * 0.22, m.h * 0.14, m.vl * 0.2);
  camara.translate(0, 0.42 * m.h, 0);
  return [camara, ...geos];
}

// ---------- Estado de cada cara: color y forma ----------
function centroDe(pos, w) {
  let sx = 0, sy = 0, sz = 0, s = 0;
  for (let i = 0; i < w.length; i++) {
    const p = w[i] ** 4;
    sx += pos[3 * i] * p; sy += pos[3 * i + 1] * p; sz += pos[3 * i + 2] * p; s += p;
  }
  if (s === 0) return null;
  const c = new THREE.Vector3(sx / s, sy / s, sz / s);
  let r2 = 0;
  for (let i = 0; i < w.length; i++) {
    const p = w[i] ** 4;
    r2 += p * ((pos[3 * i] - c.x) ** 2 + (pos[3 * i + 1] - c.y) ** 2 + (pos[3 * i + 2] - c.z) ** 2);
  }
  return { c, radio: Math.max(0.1, Math.sqrt(r2 / s)) };
}

function aplicarEstado(corona, m, registro) {
  const { geo, alturas, pertenencia, ejes } = corona;
  const pos = geo.attributes.position.array;
  const nor = geo.attributes.normal.array;
  const n = alturas.length;
  const colores = new Float32Array(n * 3);
  const tmp = new THREE.Color();
  const mezclar = (i, col, t) => {
    if (t <= 0) return;
    colores[3 * i] += (col.r - colores[3 * i]) * t;
    colores[3 * i + 1] += (col.g - colores[3 * i + 1]) * t;
    colores[3 * i + 2] += (col.b - colores[3 * i + 2]) * t;
  };

  // Esmalte natural: amarillento en el cuello, casi blanco en el borde
  const cuello = new THREE.Color('#dfc9a0'), cuerpo = new THREE.Color('#f1eadb'), borde = new THREE.Color('#f7f8f5');
  for (let i = 0; i < n; i++) {
    tmp.copy(cuello).lerp(cuerpo, suave(0, 0.5, alturas[i])).lerp(borde, suave(0.75, 1, alturas[i]));
    colores.set([tmp.r, tmp.g, tmp.b], 3 * i);
  }

  const completo = registro?.completo ?? null;
  const superficies = completo === 'implante' ? {} : registro?.superficies ?? {};
  const escala = Math.min(m.md, m.vl);

  for (const [sup, condicion] of Object.entries(superficies)) {
    const w = pertenencia[sup];
    const zona = w && centroDe(pos, w);
    if (!zona) continue;
    const { c, radio } = zona;
    const col = new THREE.Color(colorCondicion(condicion));

    if (condicion === 'caries') {
      // Hoyo en el centro de la cara, rojo con el centro más oscuro
      const oscuro = col.clone().multiplyScalar(0.45);
      const s2 = 2 * (radio * 0.7) ** 2;
      for (let i = 0; i < n; i++) {
        const d2 = (pos[3 * i] - c.x) ** 2 + (pos[3 * i + 1] - c.y) ** 2 + (pos[3 * i + 2] - c.z) ** 2;
        const g = Math.exp(-d2 / s2) * w[i];
        if (g < 0.01) continue;
        const prof = 0.075 * escala * g;
        pos[3 * i] -= nor[3 * i] * prof; pos[3 * i + 1] -= nor[3 * i + 1] * prof; pos[3 * i + 2] -= nor[3 * i + 2] * prof;
        mezclar(i, col, suave(0.12, 0.4, g));
        mezclar(i, oscuro, suave(0.55, 0.95, g) * 0.7);
      }
    } else if (condicion === 'fractura') {
      // Se corta una esquina del borde con un plano inclinado (bisel irregular)
      const eje = new THREE.Vector3(...ejes[sup]);
      const arriba = new THREE.Vector3(0, 1, 0);
      // En la cara oclusal se rompe la cúspide mesiovestibular; en las demás, la esquina mesial del borde
      const esquina = sup === 'M' || sup === 'D' ? 0 : m.signoMesial * m.md * 0.2;
      const inicio = sup === 'O'
        ? new THREE.Vector3(m.signoMesial * m.md * 0.24, m.h * 1.05, m.vl * 0.24)
        : new THREE.Vector3(c.x + esquina, m.h * 1.05, c.z);
      const pn = sup === 'O'
        ? new THREE.Vector3(m.signoMesial * 0.6, 1, 0.6).normalize()
        : eje.clone().add(arriba).add(new THREE.Vector3(esquina ? m.signoMesial * 0.5 : 0, 0, 0)).normalize();
      const plano = inicio.clone().addScaledVector(pn, -(m.anterior ? 0.26 : 0.22) * m.h);
      const ancho = Math.max(radio, 0.16) * (m.anterior ? 0.75 : 1.1);
      const p = new THREE.Vector3(), lat = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        p.fromArray(pos, 3 * i);
        lat.subVectors(p, inicio);
        lat.addScaledVector(pn, -lat.dot(pn));   // distancia al punto de inicio, medida sobre el plano del corte
        const lateral = 1 - suave(ancho * 0.8, ancho * 1.3, lat.length());
        const distancia = p.clone().sub(plano).dot(pn);
        const fuera = distancia + 0.01 * Math.sin(p.x * 19 + p.z * 13) * Math.sin(p.y * 17);   // borde irregular
        if (distancia > -0.03) mezclar(i, col, suave(0, 0.35, lateral) * suave(-0.03, 0.01, distancia));
        if (fuera <= 0 || lateral <= 0) continue;
        p.addScaledVector(pn, -fuera * lateral);
        pos[3 * i] = p.x; pos[3 * i + 1] = p.y; pos[3 * i + 2] = p.z;
      }
    } else if (condicion === 'obturacion') {
      // Restauración de borde nítido
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(pos[3 * i] - c.x, pos[3 * i + 1] - c.y, pos[3 * i + 2] - c.z);
        mezclar(i, col, suave(0.35, 0.55, w[i] * (1 - suave(radio * 1.0, radio * 1.5, d))));
      }
    } else if (condicion === 'sellante') {
      for (let i = 0; i < n; i++) mezclar(i, col, suave(0.25, 0.6, w[i]) * 0.85);
    } else {
      for (let i = 0; i < n; i++) mezclar(i, col, suave(0.3, 0.6, w[i]));   // condición nueva en el catálogo
    }
  }

  if (completo === 'endodoncia') {
    // Acceso de la endodoncia en la cara oclusal
    const zona = centroDe(pos, pertenencia.O);
    const col = new THREE.Color(COLORES.endodoncia);
    for (let i = 0; i < n && zona; i++) {
      const d = Math.hypot(pos[3 * i] - zona.c.x, pos[3 * i + 1] - zona.c.y, pos[3 * i + 2] - zona.c.z);
      mezclar(i, col, suave(0.35, 0.6, pertenencia.O[i] * (1 - suave(zona.radio * 0.5, zona.radio * 0.8, d))));
    }
  } else if (completo === 'extraccion indicada') {
    const col = new THREE.Color(COLORES['extraccion indicada']);
    for (let i = 0; i < n; i++) mezclar(i, col, 0.42);
  } else if (completo && !['sano', 'corona', 'implante', 'ausente'].includes(completo)) {
    const col = new THREE.Color(colorCondicion(completo));
    for (let i = 0; i < n; i++) mezclar(i, col, 0.5);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
}

// ---------- Arcadas ----------
export const HUECO = 0.035;   // separación entre dientes vecinos
export const GAP = 0.06;      // distancia de cada borde oclusal al plano oclusal con la boca cerrada
// Cada arcada es una parábola z = z0 - k·x² (los incisivos adelante, los molares atrás)
export const ARCOS = {
  permanente: { superior: { z0: 4.1, k: 0.40 }, inferior: { z0: 3.85, k: 0.43 } },
  temporal: { superior: { z0: 3.3, k: 0.58 }, inferior: { z0: 3.1, k: 0.62 } },
};

const largoArco = (k, x) => { const a = 2 * k * x; return (a * Math.sqrt(1 + a * a) + Math.asinh(a)) / (4 * k); };
export function puntoArco(arco, s) {
  // s: distancia sobre el arco desde la línea media (negativa = derecha del paciente)
  let a = 0, b = 12;
  for (let i = 0; i < 40; i++) { const mitad = (a + b) / 2; if (largoArco(arco.k, mitad) < Math.abs(s)) a = mitad; else b = mitad; }
  const x = Math.sign(s) * (a + b) / 2;
  return {
    x, z: arco.z0 - arco.k * x * x,
    normal: new THREE.Vector3(2 * arco.k * x, 0, 1).normalize(),   // hacia afuera (vestibular)
    angulo: Math.atan2(2 * arco.k * x, 1),
  };
}

// Un diente completo según su registro de `estado_actual`; los superiores quedan volteados (corona hacia abajo)
export function crearDiente(numero, registro) {
  const m = datosDiente(numero);
  const completo = registro?.completo ?? null;
  const grupo = new THREE.Group();   // posición y giro sobre la arcada
  const pieza = new THREE.Group();   // corona hacia arriba; los superiores se voltean
  if (m.superior) pieza.rotation.z = Math.PI;
  grupo.add(pieza);
  const mallas = [];
  const agregar = (geo, mat, parte) => {
    const malla = new THREE.Mesh(geo, mat);
    malla.userData = { numero, parte };
    pieza.add(malla);
    mallas.push(malla);
    return malla;
  };

  const corona = construirCorona(m);
  const raices = definirRaices(m);

  if (completo === 'ausente') {
    const fantasma = new THREE.MeshBasicMaterial({ color: '#8fa6a8', transparent: true, opacity: 0.16, depthWrite: false });
    agregar(corona.geo, fantasma, 'fantasma');
    raices.forEach((r) => agregar(geometriaRaiz(r), fantasma, 'fantasma'));
  } else {
    aplicarEstado(corona, m, registro);
    const translucido = completo === 'endodoncia';
    const esmalte = new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25,
      transparent: translucido, opacity: translucido ? 0.42 : 1, depthWrite: !translucido,
    });
    agregar(corona.geo, esmalte, 'corona');

    if (completo === 'implante') {
      const titanio = new THREE.MeshStandardMaterial({ color: COLORES.implante, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide });
      agregar(geometriaImplante(m), titanio, 'implante');
    } else {
      const cemento = new THREE.MeshStandardMaterial({
        color: COLOR_RAIZ, roughness: 0.65,
        transparent: translucido, opacity: translucido ? 0.38 : 1, depthWrite: !translucido,
      });
      if (completo === 'extraccion indicada') cemento.color.lerp(new THREE.Color(COLORES['extraccion indicada']), 0.35);
      raices.forEach((r) => agregar(geometriaRaiz(r), cemento, 'raiz'));
    }

    if (completo === 'corona') {
      // Corona protésica: copia algo más grande de la corona natural, en metal
      const funda = construirCorona(m).geo;
      const p = funda.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.07, p.getY(i) * 1.04 + 0.01, p.getZ(i) * 1.07);
      funda.computeVertexNormals();
      agregar(funda, new THREE.MeshStandardMaterial({ color: COLORES.corona, metalness: 0.85, roughness: 0.25 }), 'funda');
    }
    if (completo === 'endodoncia') {
      const gutapercha = new THREE.MeshStandardMaterial({
        color: COLORES.endodoncia, emissive: COLORES.endodoncia, emissiveIntensity: 0.35, roughness: 0.5,
      });
      geometriasConductos(m, raices).forEach((g) => agregar(g, gutapercha, 'conducto'));
    }
  }

  if (completo === 'extraccion indicada') {
    const x = spriteX();
    x.position.set(0, (m.superior ? -1 : 1) * m.h * 0.5, m.vl / 2 + 0.05);
    x.scale.setScalar(Math.max(m.md, 0.6) * 1.05);
    grupo.add(x);
  }
  return { grupo, pieza, mallas, m, registro: registro ?? null };
}

// Encía translúcida que sigue la arcada; sube entre diente y diente (papilas)
export function construirEncia(arco, enArco, superior) {
  enArco.sort((a, b) => a.s - b.s);
  const dirRaiz = superior ? 1 : -1;
  const interp = (s, f) => {
    if (s <= enArco[0].s) return f(enArco[0].m);
    for (let i = 1; i < enArco.length; i++) {
      if (s <= enArco[i].s) {
        const t = (s - enArco[i - 1].s) / (enArco[i].s - enArco[i - 1].s);
        return f(enArco[i - 1].m) * (1 - t) + f(enArco[i].m) * t;
      }
    }
    return f(enArco.at(-1).m);
  };
  const limites = [];
  for (let i = 1; i < enArco.length; i++) limites.push((enArco[i - 1].s + enArco[i - 1].m.md / 2 + enArco[i].s - enArco[i].m.md / 2) / 2);
  const sIni = enArco[0].s - enArco[0].m.md / 2 - 0.12;
  const sFin = enArco.at(-1).s + enArco.at(-1).m.md / 2 + 0.12;
  const muestras = Math.ceil((sFin - sIni) / 0.035);
  const perfil = 28;
  const pos = [];
  for (let i = 0; i <= muestras; i++) {
    const s = sIni + (i / muestras) * (sFin - sIni);
    const p = puntoArco(arco, s);
    const mitad = interp(s, (m) => m.vl / 2) + 0.13;
    const papila = Math.max(0, ...limites.map((b) => Math.exp(-(((s - b) / 0.13) ** 2))));
    const cuello = dirRaiz * (GAP + interp(s, (m) => m.h));
    const borde = cuello - dirRaiz * (0.05 + 0.2 * papila);
    const fondo = cuello + dirRaiz * interp(s, (m) => m.raiz) * 0.82;
    for (let j = 0; j < perfil; j++) {
      const a = (j / perfil) * Math.PI * 2;
      const u = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.5;           // -1 lingual … 1 vestibular
      const w = (Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5 + 1) / 2;  // 0 borde … 1 fondo
      pos.push(p.x + p.normal.x * u * mitad, borde + (fondo - borde) * w, p.z + p.normal.z * u * mitad);
    }
  }
  const indices = [];
  for (let i = 0; i < muestras; i++) {
    for (let j = 0; j < perfil; j++) {
      const a = i * perfil + j, b = i * perfil + ((j + 1) % perfil), c = a + perfil, d = b + perfil;
      indices.push(a, b, d, a, d, c);
    }
  }
  // Tapas de los extremos
  for (const anillo of [0, muestras]) {
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < perfil; j++) { cx += pos[3 * (anillo * perfil + j)]; cy += pos[3 * (anillo * perfil + j) + 1]; cz += pos[3 * (anillo * perfil + j) + 2]; }
    const centro = pos.length / 3;
    pos.push(cx / perfil, cy / perfil, cz / perfil);
    for (let j = 0; j < perfil; j++) indices.push(centro, anillo * perfil + j, anillo * perfil + ((j + 1) % perfil));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#e8939a', roughness: 0.5, clearcoat: 0.4, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}
