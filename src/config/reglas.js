// Reglas de negocio de YoJuego: todos los valores que se pueden ajustar, en un solo lugar.
// Un valor de negocio nuevo va acá, no escrito suelto en el código.

// Object.freeze solo congela el primer nivel: recorremos los objetos de adentro también.
const congelar = (objeto) => {
  for (const valor of Object.values(objeto)) {
    if (valor && typeof valor === 'object') congelar(valor);
  }
  return Object.freeze(objeto);
};

export const REGLAS = congelar({
  // Partido
  duracionPartidoMin: 90,
  equiposTitulares: 2,         // Cupo de titulares: tipoCancha * 2
  equiposEnListaDeEspera: 1,   // Lista de espera: un equipo (tipoCancha suplentes)

  // Votación
  maxMedallasPorVotacion: 2,
  penalizacionSaltarVotacion: 2, // Honor que se resta al saltear la votación

  // Lo que suma cada medalla
  medallas: {
    jugadorPartido: { rangoPuntos: 10 },
    actitudEsfuerzo: { rangoPuntos: 5 },
    buenCompanero: { honor: 5 }
  },

  // Rango según rangoPuntos, de mayor a menor
  rangos: [
    { nombre: 'Oro', desde: 300 },
    { nombre: 'Plata', desde: 100 },
    { nombre: 'Bronce', desde: 0 }
  ],

  // Honor
  honorInicial: 50
});

export const cupoTitulares = (tipoCancha) => tipoCancha * REGLAS.equiposTitulares;

export const cupoListaDeEspera = (tipoCancha) => tipoCancha * REGLAS.equiposEnListaDeEspera;

// Lo que suma una medalla, o null si el tipo no existe.
// Object.hasOwn evita que un tipo como "constructor" o "toString" encuentre algo heredado de Object.
export const puntosDeMedalla = (tipoMedalla) =>
  typeof tipoMedalla === 'string' && Object.hasOwn(REGLAS.medallas, tipoMedalla)
    ? REGLAS.medallas[tipoMedalla]
    : null;

export const esMedallaValida = (tipoMedalla) => puntosDeMedalla(tipoMedalla) !== null;

export const rangoSegunPuntos = (puntos) =>
  REGLAS.rangos.find(r => puntos >= r.desde)?.nombre ?? REGLAS.rangos.at(-1).nombre;
