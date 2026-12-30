// Errores que tiramos a propósito: su mensaje está pensado para mostrárselo al usuario.
// Cualquier otro error (un bug, Mongo caído, un id mal formado) es inesperado:
// va al log y el usuario ve un texto genérico.

export class AppError extends Error {
  constructor(mensaje, status = 500, opciones) {
    super(mensaje, opciones);
    this.name = this.constructor.name;
    this.status = status;
  }
}

// Lo que se buscó no existe (un partido borrado o cancelado).
export class NoEncontrado extends AppError {
  constructor(mensaje, opciones) {
    super(mensaje, 404, opciones);
  }
}

// La acción choca con una regla del juego: el partido ya empezó, ya votaste, no hay cupo.
export class ReglaDeNegocio extends AppError {
  constructor(mensaje, opciones) {
    super(mensaje, 409, opciones);
  }
}

// El usuario existe, pero no puede hacer esto (votar un partido que no jugó).
export class SinPermiso extends AppError {
  constructor(mensaje, opciones) {
    super(mensaje, 403, opciones);
  }
}

// Decide qué texto ve el usuario. Los catch de los controladores lo usan en vez de error.message.
export const mensajeParaUsuario = (error, textoGenerico) => {
  if (error instanceof AppError) return error.message;
  console.error('Error inesperado:', error);
  return textoGenerico;
};
