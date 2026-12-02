// Sprites: imágenes dibujadas en un canvas que siempre miran a la cámara.
import * as THREE from 'three';
import { COLORES, colorCondicion } from './condiciones.js';

const FUENTE = '"Instrument Sans", system-ui, sans-serif';

function lienzo(ancho, alto) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  return [c, c.getContext('2d')];
}

function textura(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Número FDI del diente y un punto de color por cada condición registrada
export function spriteEtiqueta(numero, condiciones) {
  const [c, g] = lienzo(256, 168);
  const con = condiciones.length > 0;
  g.fillStyle = con ? '#ffffff' : 'rgba(255,255,255,0.75)';
  g.strokeStyle = con ? '#0f766e' : '#c9d6d7';
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(36, 8, 184, 92, 46);
  g.fill();
  g.stroke();
  g.fillStyle = con ? '#1f2a2e' : '#5b6b70';
  g.font = `700 62px ${FUENTE}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(numero), 128, 57);
  const sep = 38;
  const x0 = 128 - ((Math.min(condiciones.length, 5) - 1) * sep) / 2;
  condiciones.slice(0, 5).forEach((cond, i) => {
    g.beginPath();
    g.arc(x0 + i * sep, 138, 15, 0, Math.PI * 2);
    g.fillStyle = colorCondicion(cond);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#ffffff';
    g.stroke();
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura(c), depthTest: false, transparent: true }));
  sprite.renderOrder = 10;
  sprite.scale.set(0.6, 0.39, 1);
  return sprite;
}

// X de "extracción indicada" delante del diente
export function spriteX() {
  const [c, g] = lienzo(256, 256);
  g.lineCap = 'round';
  for (const [ancho, color] of [[54, '#ffffff'], [32, COLORES['extraccion indicada']]]) {
    g.lineWidth = ancho;
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(50, 50);
    g.lineTo(206, 206);
    g.moveTo(206, 50);
    g.lineTo(50, 206);
    g.stroke();
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura(c), transparent: true, depthTest: false }));
  sprite.renderOrder = 11;
  return sprite;
}

// Rótulo de texto suelto ("Derecha del paciente")
export function spriteTexto(texto) {
  const [c, g] = lienzo(512, 96);
  g.font = `600 40px ${FUENTE}`;
  g.fillStyle = '#5b6b70';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texto, 256, 48);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura(c), transparent: true, depthWrite: false }));
  sprite.scale.set(2.6, 0.49, 1);
  sprite.renderOrder = 9;
  return sprite;
}
