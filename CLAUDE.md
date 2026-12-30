# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

YoJuego: web para organizar partidos de fútbol amateur (cartelera, inscripción como titular o suplente con lista de espera FIFO, y valoración entre jugadores al terminar el partido). Node.js 22, Express 5, Handlebars (`hbs`), MongoDB con Mongoose, JWT en cookie con Passport. ES modules (`"type": "module"`). El código, los comentarios y los mensajes al usuario están en español rioplatense.

## Plan de trabajo

El plan está en `docs/PLAN.md`: etapas, tareas y decisiones tomadas. Leelo antes de empezar una tarea o cuando pregunten cómo seguir, y marcá la tarea como hecha en el mismo PR.

## Comandos

- `npm run dev`: servidor con `node --watch` (se reinicia con cada cambio). `npm start` lo levanta sin watch.
- `npm test`: corre todos los tests con el runner nativo (`node --test`, toma `test/*.test.js`). No necesitan base de datos.
- Un solo archivo: `node --test test/match.test.js`. Un solo test: `node --test --test-name-pattern="FIFO" test/match.test.js`.
- `npm run seed:users` y después `npm run seed:matches`: cargan datos de prueba. Usuarios `jugador1@test.com` a `jugador35@test.com`, contraseña `password123`. **`seed:matches` borra todos los partidos y todos los votos** de la base configurada en `MONGO_URI`. Los dos seeds se conectan con `conectarParaSeed` (`src/seeds/protegerSeed.js`), que se niega a seguir con `NODE_ENV=production` o si la base real termina en `_prod`. Un seed nuevo tiene que conectarse igual, nunca con `mongoose.connect` directo. No los corras para probar el freno sin `NODE_ENV=production`.
- `npm run lint`: ESLint (`eslint.config.js`). Tiene que pasar sin errores, igual que los tests: GitHub Actions corre los dos en cada push y cada PR (`.github/workflows/ci.yml`).

No hay build.

`.env` en la raíz (se carga con `process.loadEnvFile()` en `src/config/env.js`, no con dotenv): `MONGO_URI` y `PRIVATE_KEY` son obligatorias, `PORT` toma 3000 por defecto y `MATCH_TZ_OFFSET` toma `-03:00`. Si falta `MONGO_URI`, la app tira error al arrancar. Si no puede conectar a Mongo, hace `process.exit(1)`.

Ambientes: dos bases en el mismo cluster de Atlas. `YoJuego` es la de desarrollo y pruebas, y es la del `.env`. `yojuego_prod` es la de producción: solo la usa Render, con `NODE_ENV=production`. Nunca escribas en `yojuego_prod` desde acá. Al arrancar, la app escribe en el log el nombre de la base a la que se conectó.

## Arquitectura

Capas: `routes` → `controllers/web` (arman los datos de cada vista y redirigen) → `services` (reglas de negocio) → `models`. Las reglas propias de cada entidad viven en los modelos como métodos: en `Match`, `anotarJugador` y `darDeBajaJugador` manejan cupos, lista de espera FIFO y el estado `abierto`/`completo`. En `User` (con `loadClass`), `recibirMedalla`, `actualizarRango` y `penalizarPorNoVotar`. Los services agregan las validaciones que dependen del contexto: horario, permisos y que no se vote dos veces.

### Reglas de negocio (`src/config/reglas.js`)

Todos los valores ajustables viven en `REGLAS`: duración del partido, cupos (`cupoTitulares`, `cupoListaDeEspera`), puntos por medalla (`puntosDeMedalla`), umbrales de rango (`rangoSegunPuntos`), penalización por saltar la votación, máximo de medallas y honor inicial. Un valor de negocio nuevo va ahí, nunca escrito suelto en el código. `REGLAS` está congelado en todos los niveles. El JS del navegador no puede importarlo: el valor le llega por la vista (`votar.hbs` pasa `maxMedallas` en `data-max-medallas`). `test/reglas.test.js` fija los valores actuales a través de los métodos de `User` y `Match`. Si cambiás una regla a propósito, actualizá ese test en el mismo PR.

### Errores (`src/errors.js`)

Los errores pensados para el usuario se tiran con una subclase de `AppError`: `NoEncontrado` (404), `ReglaDeNegocio` (409) o `SinPermiso` (403). Nunca con `new Error`. Los `catch` de los controladores no usan `error.message`: pasan por `mensajeParaUsuario(error, textoGenerico)`, que deja pasar el mensaje de un `AppError` y manda cualquier otro error al log con el texto genérico. El manejador central de `app.js` hace lo mismo y usa el status del `AppError`.

### Cadena de requests (`src/app.js`, `src/routes/indexRouter.js`)

1. `cargarUsuarioGlobal` corre en todas las requests: autentica el JWT sin bloquear y deja `res.locals.user`, `res.locals.isAuthenticated` y `req.user` para las vistas.
2. Las rutas de `/web` (login, registro, logout) se montan **antes** de `checkVotoPendiente`.
3. `checkVotoPendiente` (archivo `cheackVotoPendiente.js`, con ese typo) corre en todas las demás rutas. Si el usuario fue titular de un partido terminado que todavía no votó, lo redirige a `/web/votos/:id/votar`. Las rutas que contienen `/votos` o `/logout` quedan exceptuadas para no generar un loop de redirects. Si agregás rutas a ese flujo, tenelo en cuenta.
4. Las rutas protegidas usan `asegurarAutenticadoWeb` (`middlewares/auth.js`). Si falla, redirige a `/web/login?redirect=<origen>`. En un POST, el origen pasa a ser `/`.

Passport lee el token primero del header `Authorization: Bearer` y después de la cookie `jwt`. La sesión dura 7 días y no hay refresh (`services/tokenService.js`).

### Horarios (`src/utils/horarioPartido.js`)

Los partidos guardan `fecha` (Date) y `hora` ("HH:MM") por separado. La hora se interpreta en hora de Argentina aunque el servidor corra en UTC (Render). Usá siempre `momentoInicio`, `momentoFin`, `yaEmpezo` y `yaTermino`. **Nunca** armes la fecha con `new Date('YYYY-MM-DDTHH:MM')`, porque corre los partidos 3 horas. Un partido dura `REGLAS.duracionPartidoMin` (90 minutos). Las consultas a Mongo por `fecha` dejan un margen de 24 hs, porque la hora real está en `hora`.

### Concurrencia en inscripciones

`Match` tiene `optimisticConcurrency: true`. Toda modificación de un partido pasa por `modificarPartidoConReintento` en `matchService.js`, que lee, modifica, guarda y reintenta ante un `VersionError` (3 intentos). No modifiques partidos con `updateOne` ni `findByIdAndUpdate`, porque eso saltea las reglas de cupo.

### Votación (`services/voteService.js`)

- Solo pueden votar los titulares de un partido terminado, y solo a otros titulares de ese partido. Se pueden dar hasta 2 medallas por partido (`jugadorPartido`, `actitudEsfuerzo`, `buenCompanero`), sin repetir medalla ni receptor.
- Saltear la votación guarda un `Vote` con `tipoMedalla: 'salto'` sin receptor y resta `REGLAS.penalizacionSaltarVotacion` (2) de honor.
- `validarPuedeVotar` se usa tanto en el GET de la pantalla como en el POST de guardado. El índice único de `Vote` frena los dobles envíos (error 11000).
- Las medallas `jugadorPartido` y `actitudEsfuerzo` suman a `rangoPuntos`, que define el rango: Bronce, Plata desde 100, Oro desde 300 (`REGLAS.rangos`). `buenCompanero` suma solo a `honor`. Los puntos de cada medalla están en `REGLAS.medallas`. Un tipo que no existe no suma nada.

### Vistas y mensajes

Handlebars, con el layout `views/layouts/main.hbs` y los helpers registrados en `app.js`.

Los avisos al usuario son mensajes flash (`middlewares/flash.js`): `res.flash('exito' | 'error', texto)` y después `res.redirect(...)`. Nunca por la URL (`?exito=`, `?error=`), porque cualquiera podría armar un link con un aviso falso. El aviso viaja en la cookie `flash` (httpOnly, sameSite lax, secure en producción) y se borra recién en el próximo `res.render`, así que sobrevive a redirects intermedios como el de `checkVotoPendiente`. Lo muestra el partial `views/partials/avisos.hbs`, que está en el layout, junto con el `error` que pase un `res.render` sin redirect (registro fallido, cartelera que no cargó). Las vistas no tienen bloques de aviso propios, y los textos van siempre con `{{ }}` (escapados), nunca con `{{{ }}}`. La página `web/error` recibe su texto como `mensaje`, no como `error`, para que el partial no lo muestre dos veces.

Cualquier destino de redirect que venga del usuario tiene que pasar por `rutaSegura` (`utils/redireccion.js`), para evitar open redirects.

A `res.render` pasale siempre un objeto con claves fijas. Nunca `req.body` ni `req.query` directo ni esparcidos con `...`: si hace falta reusar lo que mandó el usuario, va anidado (como `valores: req.body` en el registro). `hbs` mezcla los datos de la vista con su configuración interna y eso permite leer archivos del servidor (GHSA-7f5c-rpf4-86p8, sin parche). Por eso `npm audit` lo marca siempre.

## Reglas de negocio clave

- No se puede anotar ni bajar de un partido que ya empezó, ni anotarse a uno cancelado.
- El cupo de titulares es `tipoCancha * 2` (`cupoTitulares`). La lista de espera admite como máximo un equipo, `tipoCancha` suplentes (`cupoListaDeEspera`). Cuando se baja un titular, sube el primer suplente.
