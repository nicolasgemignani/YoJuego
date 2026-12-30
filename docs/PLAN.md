# Plan de YoJuego

Qué construir y en qué orden para llevar YoJuego a producción. Es la fuente única del plan: al terminar una tarea, marcala con `[x]` en el mismo PR.

**Próxima tarea:** la primera sin marcar de la etapa actual.

## Cómo trabajar

- Una rama y un PR chico por tarea. `npm run lint` y `npm test` tienen que pasar.
- Antes de escribir código, explicar qué se va a cambiar y por qué. Nicolas está aprendiendo.
- Cada regla de negocio nueva lleva su test.
- No empezar una etapa hasta cumplir el "Termina cuando" de la anterior.
- Los pagos quedan para la etapa 4. No agregar código de pagos antes.

## Etapa 1: base confiable (actual)

- [x] Actualizar dependencias vulnerables, ESLint, CI y `.env.example`
- [x] **Errores y mensajes.** `src/errors.js` con `AppError` (mensaje y status) y sus subclases `NoEncontrado` (404), `ReglaDeNegocio` (409) y `SinPermiso` (403). Los servicios las usan, y solo esos mensajes llegan al usuario: los errores inesperados van al log y muestran un texto genérico. Los avisos dejan de viajar por la URL y pasan a una cookie de un solo uso (mensajes flash).
- [x] **Reglas en un solo lugar.** `src/config/reglas.js` con duración del partido, puntos por medalla, umbrales de rango, penalización por saltar la votación, máximo de medallas y tamaño de la lista de espera.
- [ ] **Validación de entrada.** Esquemas (Zod) para registro, login, votos e ids de la URL, con un middleware `validar`. Contraseña de 8 caracteres como mínimo. Hoy `/partidos/hola` llega hasta Mongo. En el registro, la contraseña se pide dos veces y el servidor también comprueba que coincidan; el formulario tiene un botón para mostrarla.
- [ ] **Datos.** Un solo campo `inicio` (Date en UTC) en lugar de `fecha` y `hora`, con script de migración. Índices para cartelera y votos pendientes. Medallas y honor con `$inc`. Paginar el historial.
- [ ] **Seguridad.** Límite de intentos en el login, helmet, token CSRF y logout por POST. Helmet tiene que permitir Bootstrap desde jsdelivr.
- [x] **Ambientes.** Base de producción nueva y vacía, separada de la de pruebas. Los seeds no pueden correr con `NODE_ENV=production`.
- [ ] **Prettier y logger.** Formato automático, en un PR aparte porque toca todos los archivos, y un logger en lugar de `console`.

**Termina cuando** un PR con un test roto no se puede mergear y se restauró una copia de la base al menos una vez.

## Etapa 2: el producto completo, sin plata

- [ ] **Controladores finos.** Mover `puedeAnotarse`, `cuposLibres` y similares de `matchWebController.js` a una función pura compartida entre la home y el detalle, con tests.
- [ ] **Servicios testeables.** Los servicios reciben sus dependencias en el constructor, incluido el reloj. Tests de `MatchService` y `VoteService` sin base de datos.
- [ ] **Cupos con estado propio** dentro del partido, en lugar de la lista `jugadores`. Es la base para sumar después "retenido" y "pagado" sin rehacer la inscripción.
- [ ] **Administrador.** Rol en `User`; crear, editar y cancelar partidos, con precio informativo y al menos 48 h de anticipación.
- [ ] **Link de invitación** para WhatsApp. Al registrarse se tiene que volver al partido: hoy el registro pierde el `redirect`.
- [ ] **Cuentas.** Verificar el mail y recuperar la contraseña. Teléfono opcional, sin verificar, guardado en formato internacional (E.164, por ejemplo `+5491123456789`) y visible solo para el administrador del partido.
- [ ] **Mails** de inscripción, cancelación y ascenso desde la lista de espera.

**Termina cuando** un grupo real organiza y juega un partido usando solo la app, y paga por fuera.

## Etapa 3: compromiso y reputación, sin plata

- [ ] **Corte de 24 h.** Si el partido no se llenó, se cancela y se avisa a todos.
- [ ] **Baja tardía** (menos de 24 h): resta honor.
- [ ] **Cupo urgente.** Primero se ofrece a la lista de espera y en las últimas 2 h a los jugadores libres. Sin descuento.
- [ ] **Reportes** de jugadores y valoración del administrador.

**Termina cuando** funciona todo el flujo menos los pasos de dinero. Ahí se abre al público general.

## Etapa 4: pagos, más adelante

Cobra YoJuego con una sola cuenta de Mercado Pago.

- [ ] Cupo retenido 8 minutos y Checkout Pro
- [ ] Webhook con firma validada y consulta del pago por API. No se usan capturas de comprobantes.
- [ ] Colección `Pago` con el id de Mercado Pago como índice único. Procesar dos veces el mismo aviso no cambia nada.
- [ ] Un pago que llega con el cupo vencido se asigna si sigue libre; si no, se devuelve entero
- [ ] Panel del administrador con pagos y devoluciones pendientes
- [ ] Términos, privacidad y botón de arrepentimiento, revisados por un abogado
- [ ] Pasar a planes pagos de Render y Atlas antes del primer cobro real

Devoluciones previstas:

| Situación | Se devuelve |
| --- | --- |
| Partido cancelado, o baja con más de 24 h | Todo |
| Baja tardía con reemplazo a mitad de precio | La mitad |
| Baja tardía sin reemplazo, jugador valioso | La mitad |
| Baja tardía sin reemplazo, jugador no valioso | Nada |

Jugador valioso (propuesta): 60 o más de honor y al menos 3 partidos jugados.

## Sin decidir

- ¿Quién reserva y paga la cancha, y qué pasa con la seña si se cancela?

## Decisiones tomadas

- **Aviso de `hbs` (GHSA-7f5c-rpf4-86p8):** nos quedamos con `hbs`. Solo se explota pasando datos del usuario como raíz de `res.render`, y ningún controlador lo hace. La regla quedó en `CLAUDE.md` (Vistas y mensajes).
