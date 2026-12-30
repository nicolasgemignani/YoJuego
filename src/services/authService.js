import User from '../models/User.js';
import { ReglaDeNegocio } from '../errors.js';

class AuthService {
  async registrarUsuario(datosUsuario) {
    // 💡 1. Capturamos los campos nuevos (nombre, apellido) y sacamos 'nivel' de la desestructuración
    const { nombre, apellido, email, password, posicion } = datosUsuario;

    // 2. Validar si el usuario ya existe
    const usuarioExistente = await User.buscarPorEmail(email);
    if (usuarioExistente) {
      throw new ReglaDeNegocio('El correo electrónico ya está registrado.');
    }

    // 3. Crear el nuevo usuario pasándole la estructura prolija
    const nuevoUsuario = new User({
      nombre,
      apellido,
      email,
      password,
      posicion
    });

    // 4. Guardar en la base de datos
    try {
      return await nuevoUsuario.save();
    } catch (error) {
      // Dos registros con el mismo mail a la vez: el índice único frena el segundo
      if (error.code === 11000) {
        throw new ReglaDeNegocio('El correo electrónico ya está registrado.', { cause: error });
      }
      // Falta un campo obligatorio: mostramos los mensajes del modelo, sin el prefijo técnico de Mongoose
      if (error.name === 'ValidationError') {
        const mensajes = Object.values(error.errors).map(e => e.message).join(' ');
        throw new ReglaDeNegocio(mensajes, { cause: error });
      }
      throw error;
    }
  }
}

export default new AuthService();