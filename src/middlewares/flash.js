// Mensajes flash: un aviso que se guarda en una cookie antes de un redirect
// y se muestra una sola vez en la página siguiente.
//
// Uso en un controlador:
//   res.flash('exito', '¡Te anotaste!');
//   res.redirect('/');
//
// Las vistas lo reciben en res.locals.flash ({ exito } o { error }) y lo muestra
// el partial views/partials/avisos.hbs, que está en el layout.

export const COOKIE_FLASH = 'flash';
const TIPOS = ['exito', 'error'];

const opcionesCookie = () => ({
  httpOnly: true, // El JS del navegador no la lee
  secure: process.env.NODE_ENV === 'production', // Solo por HTTPS en producción, igual que la cookie jwt
  sameSite: 'lax',
  path: '/'
});

// Lee la cookie y devuelve { exito } o { error }, o null si no hay aviso o la cookie no es válida.
export const leerFlash = (valor) => {
  if (typeof valor !== 'string') return null;
  try {
    const { tipo, texto } = JSON.parse(valor);
    if (!TIPOS.includes(tipo) || typeof texto !== 'string' || !texto) return null;
    return { [tipo]: texto };
  } catch {
    return null;
  }
};

export const flash = (req, res, next) => {
  const hayCookie = req.cookies?.[COOKIE_FLASH] !== undefined;
  let guardadoEnEstaRequest = false;

  res.locals.flash = leerFlash(req.cookies?.[COOKIE_FLASH]);

  res.flash = (tipo, texto) => {
    if (!TIPOS.includes(tipo)) throw new Error(`Tipo de aviso desconocido: ${tipo}`);
    guardadoEnEstaRequest = true;
    res.cookie(COOKIE_FLASH, JSON.stringify({ tipo, texto }), {
      ...opcionesCookie(),
      maxAge: 5 * 60 * 1000 // Si nadie lo muestra en 5 minutos, ya no tiene sentido
    });
  };

  // La cookie se borra recién cuando se muestra una página, no al leerla.
  // Si antes hay un redirect (por ejemplo checkVotoPendiente), el aviso sigue esperando.
  const renderOriginal = res.render.bind(res);
  res.render = (...args) => {
    if (hayCookie && !guardadoEnEstaRequest) res.clearCookie(COOKIE_FLASH, opcionesCookie());
    return renderOriginal(...args);
  };

  next();
};
