import Match from '../models/Match.js';
import Vote from '../models/Vote.js'; // Importamos el modelo de votos para la función de obtenerPartidosConEstadoVoto
import { yaEmpezo, yaTermino } from '../utils/horarioPartido.js';
import { NoEncontrado, ReglaDeNegocio } from '../errors.js';

const MAX_REINTENTOS = 3;

// Ejecuta una modificación de partido (leer -> modificar -> guardar) reintentando si otra
// request lo modificó en el medio (VersionError por optimisticConcurrency en el modelo).
const modificarPartidoConReintento = async (partidoId, modificar) => {
  for (let intento = 1; ; intento++) {
    const partido = await Match.findById(partidoId);
    if (!partido) {
      throw new NoEncontrado('El partido no existe.');
    }

    const resultado = modificar(partido);

    try {
      await partido.save();
      return { partido, ...resultado };
    } catch (error) {
      if (error.name === 'VersionError' && intento < MAX_REINTENTOS) continue;
      if (error.name === 'VersionError') {
        throw new ReglaDeNegocio('Mucha gente se está anotando a la vez. Probá de nuevo en unos segundos.', { cause: error });
      }
      throw error;
    }
  }
};

class MatchService {
  
  // US04: Crear un partido nuevo
  async crearPartido(datosPartido, creadorId) {
    const { fecha, hora, lugar, tipoCancha } = datosPartido;
    
    const nuevoPartido = new Match({
      fecha,
      hora,
      lugar,
      tipoCancha,
      creador: creadorId
    });

    return await nuevoPartido.save();
  }

  // US04 y US05: Traer la cartelera de partidos activos con sus jugadores vinculados
  // 💡 Modificado: Ahora populamos suplentes también por si queremos mostrar contadores en la Home
  async obtenerPartidosActivos() {
    return await Match.find({ estado: { $ne: 'cancelado' } })
      .populate('creador', 'nombre apellido email') // Si querés usar el nombre del creador
      .populate('jugadores', 'nombre apellido email posicion rango honor') // 👈 SUMAMOS NOMBRE Y APELLIDO
      .populate('suplentes', 'nombre apellido email posicion rango honor')
      .sort({ fecha: 1, hora: 1 })
      .lean();
  }

  // US06 & US15: Lógica de inscripción del jugador (Titular o Suplente automático)
  async inscribirJugador(partidoId, jugadorId) {
    return modificarPartidoConReintento(partidoId, (partido) => {
      if (partido.estado === 'cancelado') {
        throw new ReglaDeNegocio('No podés anotarte a un partido cancelado.');
      }
      if (yaEmpezo(partido)) {
        throw new ReglaDeNegocio('El partido ya empezó, no te podés anotar.');
      }

      // ⚡ Delegamos la lógica FIFO, validaciones e inserción al método del modelo
      // Retorna { tipo: 'titular' | 'suplente' } para que el controlador arme el mensaje
      return partido.anotarJugador(jugadorId);
    });
  }

  // US06 & US07: Darse de baja (Con traspaso automático FIFO de suplente a titular)
  async darDeBajaJugador(partidoId, jugadorId) {
    return modificarPartidoConReintento(partidoId, (partido) => {
      if (yaEmpezo(partido)) {
        throw new ReglaDeNegocio('El partido ya empezó, no te podés bajar.');
      }

      // ⚡ Toda la complejidad de sacar al jugador y ascender al suplente ocurre acá adentro
      return partido.darDeBajaJugador(jugadorId);
    });
  }

  // Auxiliar para traer un solo partido detallado con sus jugadores y suplentes populados
  async obtenerPartidoPorId(id) {
    return await Match.findById(id)
      .populate('creador', 'nombre apellido email')
      .populate('jugadores', 'nombre apellido email posicion rango honor') // 👈 SUMAMOS NOMBRE Y APELLIDO
      .populate('suplentes', 'nombre apellido email posicion rango honor') // 👈 SUMAMOS NOMBRE Y APELLIDO
      .lean();
  }

  async obtenerPartidosConEstadoVoto(usuarioLogueadoId) {
    // 1. Buscamos los partidos activos e inyectamos los populate necesarios (Igual que en obtenerPartidosActivos)
    const partidos = await Match.find({ estado: { $ne: 'cancelado' } })
      .populate('creador', 'nombre apellido email')
      .populate('jugadores', 'nombre apellido email posicion rango honor')
      .populate('suplentes', 'nombre apellido email posicion rango honor') // 💡 CLAVE: Ahora sí exponemos los suplentes
      .lean();

    if (!usuarioLogueadoId) {
      // Si no hay usuario logueado, ninguno tiene votos registrados
      return partidos.map(p => ({ ...p, yaVoto: false }));
    }

    // 2. Buscamos qué partidos de esta lista ya fueron votados por este usuario
    const partidosIds = partidos.map(p => p._id);
    const votosEmitidos = await Vote.find({
      votanteId: usuarioLogueadoId,
      partidoId: { $in: partidosIds }
    }).lean();

    // Creamos un Set con los IDs de los partidos ya votados para buscar rápido
    const partidosVotadosSet = new Set(votosEmitidos.map(v => v.partidoId.toString()));

    // 3. Devolvemos los partidos inyectándole la propiedad 'yaVoto'
    return partidos.map(partido => {
      return {
        ...partido,
        yaVoto: partidosVotadosSet.has(partido._id.toString())
      };
    });
  }

  // Busca si el usuario debe la votación de algún partido que jugó como titular
  async obtenerPartidoPendienteDeVoto(usuarioLogueadoId) {
    if (!usuarioLogueadoId) return null;

    const ahora = new Date();

    // 1. Solo traemos los partidos donde el usuario fue TITULAR, filtrando en Mongo
    //    (antes se traían todos los partidos con sus jugadores en cada request)
    const partidosDelUsuario = await Match.find({
      jugadores: usuarioLogueadoId,
      estado: { $ne: 'cancelado' },
      // Margen de 1 día: "fecha" puede tener cualquier hora guardada, el horario real está en "hora"
      fecha: { $lte: new Date(ahora.getTime() + 24 * 60 * 60 * 1000) }
    })
      .select('fecha hora')
      .sort({ fecha: 1 })
      .lean();

    // 2. Nos quedamos con los que ya terminaron (inicio + REGLAS.duracionPartidoMin, ver horarioPartido.js)
    const terminados = partidosDelUsuario.filter(p => yaTermino(p, ahora));
    if (terminados.length === 0) return null;

    // 3. Una sola consulta para saber en cuáles ya votó (o saltó)
    const votados = await Vote.distinct('partidoId', {
      votanteId: usuarioLogueadoId,
      partidoId: { $in: terminados.map(p => p._id) }
    });
    const votadosSet = new Set(votados.map(id => id.toString()));

    // 🔥 El primero que no votó es el que le pedimos que vote
    return terminados.find(p => !votadosSet.has(p._id.toString())) || null;
  }
}

export default new MatchService();