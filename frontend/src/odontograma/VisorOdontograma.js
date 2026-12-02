// Escena 3D del odontograma con Three.js. No depende de React: la usa el componente Odontograma3D.
//
//   const visor = new VisorOdontograma(canvas, { alSeleccionar: ({ numero, cara }) => ... });
//   visor.mostrar(estado_actual, temporal);   // estado_actual de GET /api/pacientes/{id}/odontograma
//   visor.cambiarVista('superior');           // 'frontal' | 'superior' | 'inferior'
//   visor.destruir();
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CARAS } from './anatomia.js';
import { condicionesDe } from './condiciones.js';
import { ARCOS, GAP, HUECO, construirEncia, crearDiente, puntoArco, suave } from './modelos.js';
import { spriteEtiqueta, spriteTexto } from './sprites.js';

const CONTORNO = '#0f766e';   // color de la marca para el diente elegido
const FUENTE_SPRITES = '700 62px "Instrument Sans"';

// Cámara de cada vista (para la arcada permanente; se escala según el tamaño de la arcada)
const VISTAS = {
  frontal: { cam: [0, 2.0, 16.2], obj: [0, 0, 1.3], sup: true, inf: true },
  superior: { cam: [0, -12.5, 8.6], obj: [0, 0.4, 1.3], sup: true, inf: false },
  inferior: { cam: [0, 12.5, 8.6], obj: [0, -0.4, 1.3], sup: false, inf: true },
};

const esVisible = (o) => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};

function limpiar(grupo) {
  grupo.traverse((o) => {
    o.geometry?.dispose();
    for (const mt of [o.material].flat()) {
      mt?.map?.dispose();
      mt?.dispose();
    }
  });
  grupo.clear();
}

export default class VisorOdontograma {
  constructor(canvas, { alSeleccionar } = {}) {
    this.canvas = canvas;
    this.alSeleccionar = alSeleccionar;
    this.dientes = new Map();
    this.etiquetas = [];   // { sprite, numero, condiciones }
    this.medida = { ancho: 3.7, centroZ: 1.3 };
    this.datos = { estado: [], temporal: false };
    this.vista = 'frontal';
    this.distanciaVista = 16;
    this.apertura = 0.9;
    this.vuelo = null;
    this.hover = null;
    this.seleccion = null;
    this.movimiento = null;
    this.inicioPuntero = null;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.entorno = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = this.entorno.texture;
    scene.environmentIntensity = 0.75;
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a99a, 0.6));
    const luz = new THREE.DirectionalLight(0xffffff, 1.4);
    luz.position.set(3, 6, 10);
    scene.add(luz);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 25;
    this.controls.addEventListener('start', () => { this.vuelo = null; });

    this.arcadaSup = new THREE.Group();
    this.arcadaInf = new THREE.Group();
    this.rotulos = new THREE.Group();
    scene.add(this.arcadaSup, this.arcadaInf, this.rotulos);
    this.#crearRotulos();

    this.raycaster = new THREE.Raycaster();
    this.puntero = new THREE.Vector2();
    this.eventos = {
      pointerdown: (e) => this.#alPresionar(e),
      pointerup: (e) => this.#alSoltar(e),
      pointermove: (e) => { if (!this.inicioPuntero) this.movimiento = e; },
      pointerleave: () => { this.hover = null; this.#resaltar(); },
    };
    for (const [nombre, fn] of Object.entries(this.eventos)) canvas.addEventListener(nombre, fn);

    this.observador = new ResizeObserver(() => this.#ajustar());
    this.observador.observe(canvas);
    this.#ajustar();
    this.cambiarVista('frontal', false);
    renderer.setAnimationLoop((t) => this.#cuadro(t));

    // Si la fuente del sitio aún no carga, los números se vuelven a dibujar cuando llegue
    if (document.fonts && !document.fonts.check(FUENTE_SPRITES)) {
      document.fonts.load(FUENTE_SPRITES).then(() => { if (!this.destruido) this.#redibujarEtiquetas(); }).catch(() => {});
    }
  }

  // ---------- API pública ----------

  mostrar(estadoActual = [], temporal = false) {
    this.datos = { estado: estadoActual, temporal };
    this.seleccion = null;
    this.hover = null;
    this.#construir();
    this.abrirBoca(this.apertura);
    this.cambiarVista(this.vista);
  }

  cambiarVista(nombre, animar = true) {
    const v = VISTAS[nombre] ?? VISTAS.frontal;
    this.vista = nombre;
    this.arcadaSup.visible = v.sup;
    this.arcadaInf.visible = v.inf;
    // La cámara se acerca para la dentición temporal y se aleja en pantallas angostas
    const escala = (0.45 + 0.55 * (this.medida.ancho / 3.7)) * Math.max(1, 1.45 / this.camera.aspect);
    const obj = new THREE.Vector3(v.obj[0], v.obj[1], this.medida.centroZ);
    const cam = new THREE.Vector3(...v.cam).sub(new THREE.Vector3(...v.obj)).multiplyScalar(escala).add(obj);
    this.distanciaVista = cam.distanceTo(obj);
    if (animar) this.#volarA(cam, obj);
    else {
      this.camera.position.copy(cam);
      this.controls.target.copy(obj);
    }
  }

  abrirBoca(valor) {
    this.apertura = valor;
    this.arcadaSup.position.y = valor / 2;
    this.arcadaInf.position.y = -valor / 2;
  }

  seleccionar(numero, cara = 'O') {
    if (!this.dientes.has(numero)) return;
    const cambio = this.seleccion?.numero !== numero;
    this.seleccion = { numero, cara };
    this.#resaltar();
    if (cambio) this.#enfocar(numero);
  }

  quitarSeleccion() {
    if (!this.seleccion) return;
    this.seleccion = null;
    this.#resaltar();
    this.cambiarVista(this.vista);
  }

  destruir() {
    this.destruido = true;
    this.renderer.setAnimationLoop(null);
    this.observador.disconnect();
    for (const [nombre, fn] of Object.entries(this.eventos)) this.canvas.removeEventListener(nombre, fn);
    this.controls.dispose();
    limpiar(this.arcadaSup);
    limpiar(this.arcadaInf);
    limpiar(this.rotulos);
    this.contornoMaterial?.dispose();
    this.entorno.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }

  // ---------- Construcción ----------

  #crearRotulos() {
    limpiar(this.rotulos);
    this.derecha = spriteTexto('Derecha del paciente');
    this.izquierda = spriteTexto('Izquierda del paciente');
    this.rotulos.add(this.derecha, this.izquierda);
    this.#ubicarRotulos();
  }

  #ubicarRotulos() {
    const { ancho, centroZ } = this.medida;
    this.derecha.position.set(-(ancho + 2.1), 0, centroZ);
    this.izquierda.position.set(ancho + 2.1, 0, centroZ);
  }

  #construir() {
    limpiar(this.arcadaSup);
    limpiar(this.arcadaInf);
    this.dientes.clear();
    this.etiquetas = [];
    const { estado, temporal } = this.datos;
    const porNumero = new Map(estado.map((r) => [r.diente, r]));
    const cuadrantes = temporal ? [5, 6, 7, 8] : [1, 2, 3, 4];
    const piezas = temporal ? 5 : 8;
    const alturaEtiqueta = temporal ? 2.0 : 2.95;

    for (const superior of [true, false]) {
      const arco = ARCOS[temporal ? 'temporal' : 'permanente'][superior ? 'superior' : 'inferior'];
      const arcada = superior ? this.arcadaSup : this.arcadaInf;
      const dirRaiz = superior ? 1 : -1;
      const enArco = [];
      for (const c of superior ? cuadrantes.slice(0, 2) : cuadrantes.slice(2)) {
        let s = 0;
        for (let p = 1; p <= piezas; p++) {
          const numero = c * 10 + p;
          const registro = porNumero.get(numero);
          const d = crearDiente(numero, registro);
          const centro = s + HUECO / 2 + d.m.md / 2;
          s = centro + d.m.md / 2 + HUECO / 2;
          const punto = puntoArco(arco, d.m.lado * centro);
          d.grupo.position.set(punto.x, dirRaiz * (GAP + d.m.h), punto.z);
          d.grupo.rotation.y = punto.angulo;   // la cara vestibular (+z) queda mirando hacia afuera
          arcada.add(d.grupo);

          const condiciones = condicionesDe(registro);
          const etiqueta = spriteEtiqueta(numero, condiciones);
          const fuera = d.m.vl / 2 + 0.3;
          etiqueta.position.set(punto.x + punto.normal.x * fuera, dirRaiz * (GAP + alturaEtiqueta), punto.z + punto.normal.z * fuera);
          arcada.add(etiqueta);
          this.etiquetas.push({ sprite: etiqueta, numero, condiciones });

          enArco.push({ s: d.m.lado * centro, m: d.m });
          this.dientes.set(numero, { ...d, punto });
        }
      }
      arcada.add(construirEncia(arco, enArco, superior));
    }

    // Tamaño de la arcada construida, para ubicar la cámara y los rótulos de lado
    const lista = [...this.dientes.values()];
    const zs = lista.map((d) => d.punto.z);
    this.medida.ancho = Math.max(...lista.map((d) => Math.abs(d.punto.x)));
    this.medida.centroZ = (Math.max(...zs) + Math.min(...zs)) / 2;
    this.#ubicarRotulos();
    this.#resaltar();
  }

  #redibujarEtiquetas() {
    for (const e of this.etiquetas) {
      const nuevo = spriteEtiqueta(e.numero, e.condiciones);
      e.sprite.material.map.dispose();
      e.sprite.material.map = nuevo.material.map;
      e.sprite.material.needsUpdate = true;
      nuevo.material.dispose();
    }
    this.#crearRotulos();
  }

  // ---------- Cámara ----------

  #ajustar() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  #volarA(posicion, objetivo, ms = 750) {
    // Con "reducir movimiento" activado en el sistema, la cámara salta sin animación
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ms = 1;
    this.vuelo = {
      c0: this.camera.position.clone(), c1: posicion,
      o0: this.controls.target.clone(), o1: objetivo, t0: performance.now(), ms,
    };
  }

  #enfocar(numero) {
    const d = this.dientes.get(numero);
    const arcadaOculta = d.m.superior ? !this.arcadaSup.visible : !this.arcadaInf.visible;
    if (arcadaOculta) this.cambiarVista('frontal', false);
    d.pieza.updateWorldMatrix(true, false);
    const centro = d.pieza.localToWorld(new THREE.Vector3(0, d.m.h * 0.5, 0));
    const cam = centro.clone().addScaledVector(d.punto.normal, 4.2).add(new THREE.Vector3(0, d.m.superior ? -1.8 : 1.8, 0));
    this.#volarA(cam, centro);
  }

  // ---------- Selección con el puntero ----------

  // Hover: el diente se aclara un poco. Elegido: contorno del color de la marca alrededor de la corona
  // (no se tiñe el diente para no confundir el resaltado con el color de una condición).
  #resaltar() {
    for (const [numero, d] of this.dientes) {
      const elegido = numero === this.seleccion?.numero;
      const nivel = elegido ? 0.08 : numero === this.hover ? 0.14 : 0;
      for (const malla of d.mallas) {
        const mat = malla.material;
        if (malla.userData.parte === 'fantasma') mat.opacity = elegido ? 0.45 : 0.16 + nivel * 1.5;
        else if (malla.userData.parte !== 'conducto') {
          mat.emissive.set('#ffffff');
          mat.emissiveIntensity = nivel;
        }
      }
    }
    this.contorno?.removeFromParent();
    const d = this.dientes.get(this.seleccion?.numero);
    if (!d) return;
    const corona = d.mallas.find((x) => x.userData.parte === 'funda') ?? d.mallas[0];
    this.contornoMaterial ??= new THREE.MeshBasicMaterial({ color: CONTORNO, side: THREE.BackSide });
    this.contorno = new THREE.Mesh(corona.geometry, this.contornoMaterial);
    this.contorno.scale.set(1.09, 1.05, 1.09);
    this.contorno.position.y = -0.015;
    this.contorno.raycast = () => {};   // el contorno no recibe clics
    d.pieza.add(this.contorno);
  }

  #impactoEn(evento) {
    const rect = this.canvas.getBoundingClientRect();
    this.puntero.set(((evento.clientX - rect.left) / rect.width) * 2 - 1, -((evento.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.puntero, this.camera);
    const objetos = [];
    for (const d of this.dientes.values()) if (esVisible(d.grupo)) objetos.push(...d.mallas);
    return this.raycaster.intersectObjects(objetos, false)[0] ?? null;
  }

  #caraDeImpacto(impacto) {
    const atributo = impacto.object.geometry.getAttribute('cara');
    if (!atributo || !impacto.face) return 'raiz';
    const [a, b, c] = [impacto.face.a, impacto.face.b, impacto.face.c].map((i) => atributo.getX(i));
    return CARAS[a === b || a === c ? a : b];
  }

  #alPresionar(e) {
    this.inicioPuntero = [e.clientX, e.clientY];
    this.canvas.style.cursor = 'grabbing';
  }

  #alSoltar(e) {
    this.canvas.style.cursor = this.hover ? 'pointer' : 'grab';
    if (!this.inicioPuntero) return;
    const movido = Math.hypot(e.clientX - this.inicioPuntero[0], e.clientY - this.inicioPuntero[1]);
    this.inicioPuntero = null;
    if (movido > 6) return;   // fue un arrastre para girar, no un clic
    const impacto = this.#impactoEn(e);
    if (!impacto) return;
    const seleccion = { numero: impacto.object.userData.numero, cara: this.#caraDeImpacto(impacto) };
    this.seleccionar(seleccion.numero, seleccion.cara);
    this.alSeleccionar?.(seleccion);
  }

  // Las etiquetas que se tapan entre sí se atenúan; primero se ubican la del diente elegido y las que tienen hallazgos
  #ordenarEtiquetas() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const foco = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    const cerca = this.camera.position.distanceTo(this.controls.target) * 1.7;   // de cerca, solo las del frente
    const pos = new THREE.Vector3();
    const lista = this.etiquetas.filter((e) => esVisible(e.sprite)).map((e) => {
      pos.setFromMatrixPosition(e.sprite.matrixWorld);
      const distancia = pos.distanceTo(this.camera.position);
      pos.project(this.camera);
      const escala = foco / distancia;
      return {
        e, distancia,
        x: ((pos.x + 1) / 2) * w, y: ((1 - pos.y) / 2) * h - 0.06 * escala, ancho: 0.22 * escala, alto: 0.11 * escala,
        prioridad: (e.numero === this.seleccion?.numero ? 2 : 0) + (e.condiciones.length ? 1 : 0),
      };
    }).sort((a, b) => b.prioridad - a.prioridad || a.distancia - b.distancia);
    const puestas = [];
    for (const r of lista) {
      const solapa = (q) =>
        Math.max(0, Math.min(r.x + r.ancho, q.x + q.ancho) - Math.max(r.x - r.ancho, q.x - q.ancho)) *
        Math.max(0, Math.min(r.y + r.alto, q.y + q.alto) - Math.max(r.y - r.alto, q.y - q.alto));
      const tapada = r.distancia > cerca || puestas.some((q) => solapa(q) > 0.3 * 4 * r.ancho * r.alto);
      const mat = r.e.sprite.material;
      mat.opacity += ((tapada ? 0.08 : 1) - mat.opacity) * 0.25;
      if (!tapada) puestas.push(r);
    }
  }

  #cuadro(ahora) {
    if (this.vuelo) {
      const { c0, c1, o0, o1, t0, ms } = this.vuelo;
      const t = Math.min(1, (ahora - t0) / ms);
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(c0, c1, e);
      this.controls.target.lerpVectors(o0, o1, e);
      if (t === 1) this.vuelo = null;
    }
    if (this.movimiento) {
      const nuevo = this.#impactoEn(this.movimiento)?.object.userData.numero ?? null;
      this.movimiento = null;
      if (nuevo !== this.hover) {
        this.hover = nuevo;
        this.#resaltar();
        this.canvas.style.cursor = nuevo ? 'pointer' : 'grab';
      }
    }
    this.controls.update();
    this.camera.updateMatrixWorld();
    this.#ordenarEtiquetas();
    // Los rótulos de lado se ocultan al acercarse a un diente y en pantallas verticales
    const alejado = this.camera.position.distanceTo(this.controls.target) / this.distanciaVista;
    for (const r of [this.derecha, this.izquierda]) {
      r.material.opacity = this.camera.aspect < 0.9 ? 0 : suave(0.55, 0.8, alejado);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
