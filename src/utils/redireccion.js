// Solo aceptamos rutas internas de la app (ej: "/partidos/123").
// Rechazamos URLs absolutas ("https://..."), protocol-relative ("//sitio.com")
// y variantes con barra invertida ("/\sitio.com"), que el navegador trata como externas.
export const esRutaInterna = (ruta) =>
  typeof ruta === 'string' &&
  ruta.startsWith('/') &&
  !ruta.startsWith('//') &&
  !ruta.startsWith('/\\');

export const rutaSegura = (ruta, porDefecto = '/') => (esRutaInterna(ruta) ? ruta : porDefecto);
