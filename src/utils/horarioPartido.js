// Utilidades de horario de los partidos.
//
// Los partidos guardan la fecha (Date) y la hora ("HH:MM") por separado, y la hora
// está pensada en hora de Argentina. El servidor (por ejemplo en Render) corre en UTC,
// así que NO podemos armar la fecha con `new Date('YYYY-MM-DDTHH:MM:00')`: eso la
// interpreta en la zona del servidor y corre todos los partidos 3 horas.
// Por eso fijamos el offset de forma explícita (Argentina no tiene horario de verano).

import { REGLAS } from '../config/reglas.js';

export const OFFSET_ZONA_HORARIA = process.env.MATCH_TZ_OFFSET || '-03:00';
export const DURACION_PARTIDO_MS = REGLAS.duracionPartidoMin * 60 * 1000;

// Devuelve el Date exacto en que arranca el partido.
export const momentoInicio = (partido) => {
  const fechaString = new Date(partido.fecha).toISOString().split('T')[0];
  return new Date(`${fechaString}T${partido.hora}:00${OFFSET_ZONA_HORARIA}`);
};

// Devuelve el Date en que termina el partido (inicio + REGLAS.duracionPartidoMin).
export const momentoFin = (partido) =>
  new Date(momentoInicio(partido).getTime() + DURACION_PARTIDO_MS);

export const yaEmpezo = (partido, ahora = new Date()) => ahora > momentoInicio(partido);

export const yaTermino = (partido, ahora = new Date()) => ahora > momentoFin(partido);
