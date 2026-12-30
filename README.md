# YoJuego

Web para organizar partidos de fútbol amateur: cartelera de partidos, inscripción como titular o suplente (lista de espera FIFO) y valoración entre jugadores al terminar cada partido (medallas, rango y honor).

Stack: Node.js 22, Express 5, Handlebars, MongoDB (Mongoose), JWT en cookie con Passport.

## Cómo correrlo

1. Instalar dependencias: `npm install`
2. Copiar `.env.example` como `.env` en la raíz y completar los valores:

   ```
   MONGO_URI=mongodb+srv://...
   PRIVATE_KEY=una-clave-larga-y-secreta
   PORT=3000
   # Opcional: offset horario de los partidos (por defecto Argentina, -03:00)
   # MATCH_TZ_OFFSET=-03:00
   ```

3. Cargar datos de prueba (opcional): `npm run seed:users` y después `npm run seed:matches`. Los usuarios son `jugador1@test.com` a `jugador35@test.com`, con contraseña `password123`.
4. Levantar el servidor: `npm run dev` (se reinicia solo con cada cambio) o `npm start`.

## Ambientes

Hay dos bases de MongoDB en el mismo cluster de Atlas:

| Base | Para qué | Dónde se configura |
| --- | --- | --- |
| `YoJuego` | Desarrollo y pruebas | `MONGO_URI` en tu `.env` |
| `yojuego_prod` | Producción | Variables de entorno de Render, con `NODE_ENV=production` |

- Nunca pongas la URI de producción en tu `.env`.
- Los seeds borran datos (`seed:matches` borra todos los partidos y votos), así que se niegan a correr con `NODE_ENV=production` o contra una base cuyo nombre termine en `_prod`. Lo controlan con la base a la que se conectaron de verdad, antes de borrar nada (`src/seeds/protegerSeed.js`).
- Al arrancar, la app escribe en el log a qué base se conectó (`MongoDB Atlas Conectado: … (base: …)`). En Render tiene que decir `yojuego_prod`.

## Tests

`npm test` corre los tests con el runner de Node (`node --test`). No necesitan base de datos. `npm run lint` revisa el código con ESLint.

GitHub Actions corre las dos cosas en cada push y cada PR.

## Estructura

- `src/routes`: rutas web (`/web/login`, `/partidos/:id`, `/web/votos/...`).
- `src/controllers/web`: arman los datos para cada vista.
- `src/services`: reglas del negocio (inscripción, votación, tokens).
- `src/models`: esquemas de Mongoose con la lógica propia de cada entidad (cupos, lista de espera, medallas).
- `src/middlewares`: autenticación y el control que obliga a votar los partidos jugados.
- `src/utils`: horarios de los partidos y validación de redirecciones.
- `src/views`: vistas Handlebars.

## Reglas importantes

- La hora de los partidos se interpreta en hora de Argentina, aunque el servidor esté en UTC (ver `src/utils/horarioPartido.js`).
- Solo los titulares de un partido terminado pueden valorarlo, y solo a otros titulares de ese partido.
- No se puede anotar ni bajar de un partido que ya empezó.
