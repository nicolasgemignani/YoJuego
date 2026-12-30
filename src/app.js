import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import hbs from 'hbs';
import cookieParser from 'cookie-parser';
import passport from './config/passport.js';
import conectarDB from './config/db.js';
import { variables } from './config/env.js';
import { AppError, mensajeParaUsuario } from './errors.js';

import indexRouter from './routes/indexRouter.js'

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import cargarUsuarioGlobal from './middlewares/cargarUsuario.js';
import { flash } from './middlewares/flash.js';

const app = express();

// Middlewares de lectura de datos
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieParser());
app.use(flash); // res.flash() y res.locals.flash, antes de cualquier ruta

// Inicializar Passport 
app.use(passport.initialize());

// Middlewares globales de UI / Contexto (Ahora sí queda ultra limpio)
app.use(cargarUsuarioGlobal);

// CONFIGURACIÓN DE HANDLEBARS
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// REGISTRA EL HELPER EN HBS
hbs.registerHelper('logicaSumaUno', (index) => {
  return index + 1;
});

hbs.registerHelper('iniciales', function(nombre, apellido) {
  if (!nombre || !apellido) return '';
  return `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase();
});

hbs.registerHelper('lowercase', function(texto) {
  if (!texto) return '';
  return texto.toLowerCase();
});

// Definir el layout por defecto de forma global
app.set('view options', { layout: 'layouts/main' });
hbs.registerPartials(path.join(__dirname, 'views', 'partials'));

// Intentar conectar la Base de Datos antes de levantar el servidor
await conectarDB();

app.use(express.static(path.join(__dirname, 'public')));

// Rutas de la aplicacion
app.use(indexRouter)

// 404: ninguna ruta respondió
app.use((req, res) => {
  res.status(404).render('web/error', {
    titulo: 'Página no encontrada',
    mensaje: 'La página que buscás no existe o se movió.'
  });
});

// Manejo central de errores no capturados (Express 5 también captura los de funciones async)
// Un AppError trae su propio mensaje y status; cualquier otro error va al log y muestra el texto genérico.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err instanceof AppError ? err.status : 500;
  res.status(status).render('web/error', {
    mensaje: mensajeParaUsuario(err, 'Ocurrió un error inesperado. Probá de nuevo en unos minutos.')
  });
});

// Escuchar en el puerto configurado
app.listen(variables.PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${variables.PORT}`);
});