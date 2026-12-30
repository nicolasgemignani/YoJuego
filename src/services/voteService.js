import Vote from '../models/Vote.js';
import User from '../models/User.js';
import Match from '../models/Match.js';
import { yaTermino } from '../utils/horarioPartido.js';
import { REGLAS, esMedallaValida } from '../config/reglas.js';
import { NoEncontrado, ReglaDeNegocio, SinPermiso } from '../errors.js';

const esTitularDe = (partido, usuarioId) =>
  partido.jugadores.some(id => id.toString() === usuarioId.toString());

class VoteService {
  // Verifica que el usuario pueda votar este partido y devuelve el partido.
  // La usan tanto la pantalla de votación como el guardado, para que no se pueda saltear con un POST directo.
  async validarPuedeVotar(partidoId, votanteId) {
    const partido = await Match.findById(partidoId).select('fecha hora jugadores estado').lean();
    if (!partido || partido.estado === 'cancelado') {
      throw new NoEncontrado('Partido no encontrado.');
    }
    if (!yaTermino(partido)) {
      throw new ReglaDeNegocio('El partido todavía no terminó, la valoración se habilita al finalizar.');
    }
    if (!esTitularDe(partido, votanteId)) {
      throw new SinPermiso('Solo los jugadores que jugaron el partido pueden valorarlo.');
    }

    // 🛡️ CANDADO BACKEND 1: Evitar doble votación
    const yaVotoEnEstePartido = await Vote.exists({ partidoId, votanteId });
    if (yaVotoEnEstePartido) {
      throw new ReglaDeNegocio('Ya registraste tus valoraciones para este partido. No podés votar dos veces.');
    }

    return partido;
  }

  async procesarVotacion({ partidoId, votanteId, votos, salto }) {
    const partido = await this.validarPuedeVotar(partidoId, votanteId);

    // CASO A: El usuario decidió saltar la votación
    if (salto) {
      // Primero el testigo: si llega un doble envío, el índice único hace fallar el segundo
      // y la penalización se aplica una sola vez.
      await this.#guardarVotos([{ partidoId, votanteId, tipoMedalla: 'salto' }]);

      const usuario = await User.findById(votanteId);
      if (usuario) {
        usuario.penalizarPorNoVotar(); // Resta REGLAS.penalizacionSaltarVotacion de honor (secreto)
        await usuario.save();
      }

      return { msg: 'Votación procesada correctamente.' };
    }

    // CASO B: El usuario envió sus valoraciones (Máximo 2 votos).
    // ✅ Validamos TODO antes de guardar nada, así no quedan votos a medias.
    if (!Array.isArray(votos) || votos.length === 0) {
      throw new ReglaDeNegocio('Deberías seleccionar al menos una medalla o saltar la votación.');
    }
    if (votos.length > REGLAS.maxMedallasPorVotacion) {
      throw new ReglaDeNegocio(`No podés otorgar más de ${REGLAS.maxMedallasPorVotacion} medallas por partido.`);
    }

    for (const { receptorId, tipoMedalla } of votos) {
      if (!esMedallaValida(tipoMedalla)) {
        throw new ReglaDeNegocio('Medalla inválida.');
      }
      if (!receptorId) {
        throw new ReglaDeNegocio('Falta el jugador que recibe la medalla.');
      }
      if (receptorId.toString() === votanteId.toString()) {
        throw new ReglaDeNegocio('No seas fantasma, no podés votarte a vos mismo.');
      }
      if (!esTitularDe(partido, receptorId)) {
        throw new ReglaDeNegocio('Solo podés valorar a jugadores que estuvieron en el partido.');
      }
    }

    // 🛡️ CANDADO BACKEND 2: Cada medalla y cada jugador una sola vez por envío
    const medallas = votos.map(v => v.tipoMedalla);
    if (new Set(medallas).size !== medallas.length) {
      throw new ReglaDeNegocio('No podés repetir el mismo honor. Cada medalla debe ser para un jugador distinto.');
    }
    const receptores = votos.map(v => v.receptorId.toString());
    if (new Set(receptores).size !== receptores.length) {
      throw new ReglaDeNegocio('Cada jugador puede recibir una sola medalla tuya por partido.');
    }

    // Guardamos todos los votos juntos. Si falla, no se reparte ninguna medalla.
    await this.#guardarVotos(votos.map(({ receptorId, tipoMedalla }) => ({
      partidoId,
      votanteId,
      receptorId,
      tipoMedalla
    })));

    // Recién ahora actualizamos los perfiles de los que recibieron medalla
    for (const { receptorId, tipoMedalla } of votos) {
      const jugadorReceptor = await User.findById(receptorId);
      if (jugadorReceptor) {
        jugadorReceptor.recibirMedalla(tipoMedalla); // Suma puntos de rango o honor + recalcula rango
        await jugadorReceptor.save();
      }
    }

    return { msg: 'Valoracion procesada con éxito. ¡Gracias por sumar a la comunidad!' };
  }

  async #guardarVotos(documentos) {
    try {
      await Vote.insertMany(documentos, { ordered: true });
    } catch (error) {
      // Doble envío del formulario: el índice único de Vote frena el segundo
      if (error.code === 11000) {
        throw new ReglaDeNegocio('Ya registraste tus valoraciones para este partido. No podés votar dos veces.', { cause: error });
      }
      throw error;
    }
  }
}

export default new VoteService();
