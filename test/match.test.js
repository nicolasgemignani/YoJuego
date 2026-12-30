import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Match from '../src/models/Match.js';

const id = () => new mongoose.Types.ObjectId();

const nuevoPartido = () => {
  const partido = new Match({
    fecha: new Date(), hora: '20:00', lugar: 'Cancha', tipoCancha: 5, creador: id()
  });
  partido.cupoMaximo = 10;
  return partido;
};

test('los primeros 10 entran de titulares y el resto a la lista de espera', () => {
  const partido = nuevoPartido();
  for (let i = 0; i < 10; i++) assert.equal(partido.anotarJugador(id()).tipo, 'titular');
  assert.equal(partido.estado, 'completo');
  assert.equal(partido.anotarJugador(id()).tipo, 'suplente');
});

test('la lista de espera tiene como máximo un equipo (5 en fútbol 5)', () => {
  const partido = nuevoPartido();
  for (let i = 0; i < 15; i++) partido.anotarJugador(id());
  assert.throws(() => partido.anotarJugador(id()), { name: 'ReglaDeNegocio', message: /completamente llenos/ });
});

test('no te podés anotar dos veces', () => {
  const partido = nuevoPartido();
  const jugador = id();
  partido.anotarJugador(jugador);
  assert.throws(() => partido.anotarJugador(jugador), { name: 'ReglaDeNegocio', message: /Ya estás inscrito/ });
});

test('cuando se baja un titular, sube el primer suplente (FIFO)', () => {
  const partido = nuevoPartido();
  const titulares = Array.from({ length: 10 }, id);
  titulares.forEach(j => partido.anotarJugador(j));
  const primerSuplente = id();
  partido.anotarJugador(primerSuplente);
  partido.anotarJugador(id());

  partido.darDeBajaJugador(titulares[0]);

  assert.ok(partido.jugadores.some(j => j.equals(primerSuplente)));
  assert.equal(partido.jugadores.length, 10);
  assert.equal(partido.suplentes.length, 1);
});

test('si se baja un titular sin suplentes, el partido vuelve a estar abierto', () => {
  const partido = nuevoPartido();
  const titulares = Array.from({ length: 10 }, id);
  titulares.forEach(j => partido.anotarJugador(j));
  partido.darDeBajaJugador(titulares[0]);
  assert.equal(partido.estado, 'abierto');
});

test('no te podés bajar de un partido al que no te anotaste', () => {
  const partido = nuevoPartido();
  assert.throws(() => partido.darDeBajaJugador(id()), { name: 'ReglaDeNegocio', message: /No estás anotado/ });
});
