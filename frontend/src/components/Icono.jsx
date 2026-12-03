// Íconos de línea propios (24×24, trazo de 1.75). Toman el color del texto que los rodea.
const TRAZOS = {
  inicio: <path d="M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  pacientes: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c.6-3.3 2.8-5.2 5.5-5.2s4.9 1.9 5.5 5.2" />
      <path d="M15.2 5.6a3 3 0 0 1 0 5.8M17 14.6c2 .6 3.2 2.3 3.6 4.9" />
    </>
  ),
  reportes: <path d="M4 20h16M7 20v-6.5M12 20V6M17 20v-9.5" />,
  personal: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="12" cy="10" r="2.6" />
      <path d="M7.8 17c.8-2 2.3-3.1 4.2-3.1s3.4 1.1 4.2 3.1" />
    </>
  ),
  catalogo: (
    <>
      <rect x="5" y="4.5" width="14" height="16" rx="2" />
      <path d="M9 3.5h6v2.5H9zM8.8 11h6.4M8.8 15h4.2" />
    </>
  ),
  buscar: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m19.5 19.5-4-4" />
    </>
  ),
  mas: <path d="M12 5v14M5 12h14" />,
  diente: (
    <path d="M7.6 4C5.1 4 4 6 4 8.4c0 2.2.8 3.6 1.4 5.4.5 1.6.6 3.3 1 4.8.3 1 .9 1.4 1.4 1.4.9 0 1.1-.9 1.4-2.4.3-1.6.8-3.1 2.8-3.1s2.5 1.5 2.8 3.1c.3 1.5.5 2.4 1.4 2.4.5 0 1.1-.4 1.4-1.4.4-1.5.5-3.2 1-4.8.6-1.8 1.4-3.2 1.4-5.4C20 6 18.9 4 16.4 4c-1.9 0-2.7 1-4.4 1S9.5 4 7.6 4z" />
  ),
  alerta: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.6v5.2M12 16.3v.1" />
    </>
  ),
  vacio: <path d="M4 13.5 6.6 6h10.8L20 13.5V18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13.5h4.6l1.2 2.2h4.4l1.2-2.2H20" />,
  imagen: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4.5 17.5 5-4.4 3.8 3.2 2.6-2.2 3.6 3.2" />
    </>
  ),
  calendario: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M9 3.5v4M15 3.5v4" />
    </>
  ),
  listo: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  salir: <path d="M14 4.5h4a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4M10 16.5 5.5 12 10 7.5M5.5 12H15" />,
  llave: (
    <>
      <circle cx="8" cy="15" r="3.5" />
      <path d="m10.5 12.5 8-8M15.5 7.5l2.5 2.5M13 10l2 2" />
    </>
  ),
  telefono: (
    <path d="M6.5 4h2.8l1.4 3.9-1.9 1.3a10.5 10.5 0 0 0 6 6l1.3-1.9 3.9 1.4v2.8a1.6 1.6 0 0 1-1.7 1.6A14.6 14.6 0 0 1 4.9 5.7 1.6 1.6 0 0 1 6.5 4z" />
  ),
};

export default function Icono({ nombre, className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
         strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {TRAZOS[nombre]}
    </svg>
  );
}
