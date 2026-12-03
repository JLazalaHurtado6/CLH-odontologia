// Qué secciones ve cada cargo (columna `cargo` de la tabla empleado, que llega en la sesión).
// El menú, las rutas y los enlaces entre pantallas salen de estas dos listas.
// Esto solo decide qué pantallas muestra el front: la API no revisa el cargo.

// Todas las secciones del menú, en el orden en que aparecen
export const SECCIONES = {
  inicio: { ruta: '/', texto: 'Inicio', icono: 'inicio' },
  pacientes: { ruta: '/pacientes', texto: 'Pacientes', icono: 'pacientes' },
  reportes: { ruta: '/reportes', texto: 'Reportes', icono: 'reportes' },
  personal: { ruta: '/personal', texto: 'Personal', icono: 'personal' },
  catalogo: { ruta: '/catalogo', texto: 'Catálogo', icono: 'catalogo' },
};

// Secciones permitidas por cargo
export const ACCESO = {
  administrador: ['inicio', 'pacientes', 'reportes', 'personal', 'catalogo'],
  odontologo: ['pacientes', 'catalogo'],
  recepcion: ['inicio', 'pacientes', 'catalogo'],
};

export function puedeVer(cargo, seccion) {
  return (ACCESO[cargo] ?? []).includes(seccion);
}

// Secciones del menú de un cargo, con su clave: [{ clave, ruta, texto, icono }]
export function seccionesDe(cargo) {
  return Object.entries(SECCIONES)
    .filter(([clave]) => puedeVer(cargo, clave))
    .map(([clave, s]) => ({ clave, ...s }));
}

// Primera pantalla del cargo: Inicio si la tiene; si no, su primera sección.
// Un cargo sin secciones solo puede cambiar su contraseña.
export function rutaInicial(cargo) {
  return seccionesDe(cargo)[0]?.ruta ?? '/contrasena';
}

// Sección a la que pertenece una ruta ('/pacientes/4/odontograma' -> 'pacientes').
// Devuelve null para las rutas que todos pueden abrir, como /contrasena.
export function seccionDeRuta(pathname) {
  if (pathname === '/') return 'inicio';
  const primera = pathname.split('/')[1];
  return primera in SECCIONES ? primera : null;
}

// Adónde llevar a alguien después de iniciar sesión: a la página que había pedido si su
// cargo puede verla, o a su primera pantalla.
export function destinoPara(cargo, pathname) {
  if (!pathname || pathname === '/login' || pathname === '/') return rutaInicial(cargo);
  const seccion = seccionDeRuta(pathname);
  return seccion === null || puedeVer(cargo, seccion) ? pathname : rutaInicial(cargo);
}
