import jwt from 'jsonwebtoken';
import { variables } from '../config/env.js';

// La sesión dura 7 días. Antes el token vencía a los 15 minutos y no había refresh,
// así que la app te deslogueaba a cada rato.
export const DURACION_SESION = '7d';
export const DURACION_SESION_MS = 7 * 24 * 60 * 60 * 1000;

class TokenService {
  // Generar el token de sesión
  generarAccessToken(usuarioId) {
    return jwt.sign({ id: usuarioId }, variables.PRIVATE_KEY, {
      expiresIn: DURACION_SESION
    });
  }

  // Verificar un token manualmente si hiciera falta
  verificarToken(token) {
    try {
      return jwt.verify(token, variables.PRIVATE_KEY);
    } catch (error) {
      return null;
    }
  }
}

export default new TokenService();
