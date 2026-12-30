import User from '../../models/User.js';
import voteService from '../../services/voteService.js';
import { ReglaDeNegocio, mensajeParaUsuario } from '../../errors.js';
import { REGLAS } from '../../config/reglas.js';

// Renderiza la pantalla con las cartas estilo FIFA
export const mostrarPantallaVotacion = async (req, res) => {
  try {
    const { idPartido } = req.params;
    const usuarioLogueadoId = req.user._id;

    // 1. Verificamos que el partido exista, haya terminado, que el usuario lo haya jugado
    //    y que todavía no haya votado (si no, lo mandamos al inicio con el motivo)
    const partido = await voteService.validarPuedeVotar(idPartido, usuarioLogueadoId);

    // 2. Traemos a los demás titulares (sin el que vota, así no se puede auto-votar)
    const compañeros = await User.find({
      _id: { $in: partido.jugadores, $ne: usuarioLogueadoId }
    }).select('nombre apellido posicion rango').lean();

    // 3. Renderizamos la vista pasándole los datos limpios
    res.render('web/votar', {
      partidoId: partido._id,
      jugadores: compañeros,
      maxMedallas: REGLAS.maxMedallasPorVotacion // Lo usan el texto y el JS del navegador
    });

  } catch (error) {
    res.flash('error', mensajeParaUsuario(error, 'No pudimos cargar la votación. Probá de nuevo en unos minutos.'));
    res.redirect('/');
  }
};

// Esta es la que ya tenías armada antes para procesar el POST
export const guardarValoraciones = async (req, res) => {
  try {
    const { partidoId, votos, salto } = req.body;
    const votanteId = req.user._id;

    // Deserializamos el string JSON que manda el JS del cliente
    let votosParseados;
    try {
      votosParseados = votos ? JSON.parse(votos) : [];
    } catch {
      throw new ReglaDeNegocio('No pudimos leer tus valoraciones. Probá de nuevo.');
    }

    const resultado = await voteService.procesarVotacion({
      partidoId,
      votanteId,
      votos: votosParseados,
      salto: salto === 'true' || salto === true
    });

    res.flash('exito', resultado.msg);
    res.redirect('/');

  } catch (error) {
    const partidoId = encodeURIComponent(req.body.partidoId || '');
    res.flash('error', mensajeParaUsuario(error, 'No pudimos guardar tus valoraciones. Probá de nuevo en unos minutos.'));
    res.redirect(`/web/votos/${partidoId}/votar`);
  }
};