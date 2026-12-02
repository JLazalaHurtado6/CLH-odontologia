import { useEffect, useState } from 'react';
import Icono from './Icono.jsx';

// Foto con proporción fija y recorte object-fit: cover.
// Las fotos van en frontend/public/img (ver frontend/README.md). Mientras el archivo no exista,
// se muestra un marcador con la descripción de la foto que corresponde a ese espacio.
// `children` es un texto encima de la foto, con un degradado para que se lea.
export default function Imagen({ src, alt = '', descripcion, proporcion, className = '', children }) {
  const [falla, setFalla] = useState(false);
  useEffect(() => setFalla(false), [src]);

  const clases = ['imagen', className, falla ? 'imagen-sin-foto' : ''].filter(Boolean).join(' ');
  return (
    <figure className={clases} style={proporcion ? { '--proporcion': proporcion } : undefined}>
      {falla ? (
        <div className="imagen-marcador" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
          <Icono nombre="imagen" />
          <span>{descripcion}</span>
          <small>{src}</small>
        </div>
      ) : (
        <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFalla(true)} />
      )}
      {children && <figcaption className="imagen-texto">{children}</figcaption>}
    </figure>
  );
}
