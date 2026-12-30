// Fija los valores de negocio pasando por los métodos de verdad de User y Match.
// Si un refactor cambia un número, alguno de estos tests falla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Match from '../src/models/Match.js';
import { momentoInicio, momentoFin } from '../src/utils/horarioPartido.js';

const id = () => new mongoose.Types.ObjectId();
const usuario = (campos = {}) => new User({ nombre: 'A', apellido: 'B', email: 'a@b.com', password: 'x', ...campos });

const partido = async (tipoCancha) => {
  const p = new Match({ fecha: new Date('2026-12-30T00:00:00Z'), hora: '20:00', lugar: 'Cancha', tipoCancha, creador: id() });
  await p.validate(); // Corre el pre('validate') que calcula cupoMaximo (validateSync no lo corre)
  return p;
};

// --- Rango ---

test('rango: Bronce hasta 99 puntos, Plata desde 100, Oro desde 300', () => {
  const casos = [[0, 'Bronce'], [99, 'Bronce'], [100, 'Plata'], [299, 'Plata'], [300, 'Oro'], [1000, 'Oro']];
  for (const [rangoPuntos, esperado] of casos) {
    const u = usuario({ rangoPuntos });
    u.actualizarRango();
    assert.equal(u.rango, esperado, `${rangoPuntos} puntos`);
  }
});

// --- Medallas ---

test('jugadorPartido suma 10 de rango y no toca el honor', () => {
  const u = usuario();
  u.recibirMedalla('jugadorPartido');
  assert.equal(u.medallas.jugadorPartido, 1);
  assert.equal(u.rangoPuntos, 10);
  assert.equal(u.honor, 50);
});

test('actitudEsfuerzo suma 5 de rango y no toca el honor', () => {
  const u = usuario();
  u.recibirMedalla('actitudEsfuerzo');
  assert.equal(u.medallas.actitudEsfuerzo, 1);
  assert.equal(u.rangoPuntos, 5);
  assert.equal(u.honor, 50);
});

test('buenCompanero suma 5 de honor y no toca el rango', () => {
  const u = usuario();
  u.recibirMedalla('buenCompanero');
  assert.equal(u.medallas.buenCompanero, 1);
  assert.equal(u.honor, 55);
  assert.equal(u.rangoPuntos, 0);
});

test('una medalla que cruza el umbral sube el rango', () => {
  const u = usuario({ rangoPuntos: 95 });
  u.recibirMedalla('jugadorPartido');
  assert.equal(u.rangoPuntos, 105);
  assert.equal(u.rango, 'Plata');
});

test('un tipo de medalla que no existe no suma nada y no rompe', () => {
  // Incluye nombres que todo objeto de JS hereda, por si alguien busca la medalla con obj[tipo]
  for (const tipo of ['inventada', 'salto', 'constructor', 'toString', '__proto__', 'hasOwnProperty', undefined, null, '']) {
    const u = usuario({ rangoPuntos: 40, honor: 50 });
    assert.doesNotThrow(() => u.recibirMedalla(tipo), String(tipo));
    assert.equal(u.rangoPuntos, 40, String(tipo));
    assert.equal(u.honor, 50, String(tipo));
    assert.deepEqual(
      { ...u.medallas.toObject() },
      { jugadorPartido: 0, actitudEsfuerzo: 0, buenCompanero: 0 },
      String(tipo)
    );
    assert.equal(u.rango, 'Bronce', String(tipo));
  }
});

// --- Honor ---

test('el honor inicial es 50', () => {
  assert.equal(usuario().honor, 50);
});

test('saltar la votación resta 2 de honor y nunca baja de 0', () => {
  const casos = [[50, 48], [2, 0], [1, 0], [0, 0]];
  for (const [antes, despues] of casos) {
    const u = usuario({ honor: antes });
    u.penalizarPorNoVotar();
    assert.equal(u.honor, despues, `honor ${antes}`);
  }
});

// --- Cupos ---

test('cupos: dos equipos de titulares y un equipo de lista de espera', async () => {
  for (const [tipoCancha, titulares, suplentes] of [[5, 10, 5], [7, 14, 7], [11, 22, 11]]) {
    const p = await partido(tipoCancha);
    assert.equal(p.cupoMaximo, titulares, `fútbol ${tipoCancha}`);
    for (let i = 0; i < titulares; i++) assert.equal(p.anotarJugador(id()).tipo, 'titular');
    for (let i = 0; i < suplentes; i++) assert.equal(p.anotarJugador(id()).tipo, 'suplente');
    assert.throws(() => p.anotarJugador(id()), /completamente llenos/, `fútbol ${tipoCancha}`);
  }
});

// --- Duración ---

test('un partido dura 90 minutos', async () => {
  const p = await partido(5);
  assert.equal(momentoFin(p) - momentoInicio(p), 90 * 60 * 1000);
});
