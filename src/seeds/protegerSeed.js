// Freno de los seeds: borran datos, así que nunca pueden correr contra producción.
//
// Producción es NODE_ENV=production o una base cuyo nombre termina en "_prod" (por ejemplo yojuego_prod).
// El nombre se toma de la conexión real y no de la URI: una URI sin base termina en "test",
// y una con varios hosts ni siquiera se puede leer con new URL().
import mongoose from 'mongoose';

export const esBaseDeProduccion = (nombreBase) => /_prod$/i.test(nombreBase ?? '');

// Tira un error si el seed no debe correr. No toca la base: se puede testear sin Mongo.
export const validarAmbienteSeed = ({ nodeEnv, nombreBase }) => {
  if (nodeEnv === 'production') {
    throw new Error('Los seeds no corren con NODE_ENV=production: borran datos.');
  }
  if (esBaseDeProduccion(nombreBase)) {
    throw new Error(`Los seeds no corren contra "${nombreBase}": es una base de producción (termina en _prod).`);
  }
};

// Se conecta y valida antes de devolver el control. Si no se puede seguir, se desconecta y tira el error,
// así el seed nunca llega a su primer deleteMany.
export const conectarParaSeed = async (uri) => {
  await mongoose.connect(uri);
  const nombreBase = mongoose.connection.name;
  try {
    validarAmbienteSeed({ nodeEnv: process.env.NODE_ENV, nombreBase });
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
  console.log(`🔌 Conectado a la base "${nombreBase}" para cargar datos de prueba.`);
};
