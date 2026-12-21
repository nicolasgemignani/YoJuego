import { test } from 'node:test';
import assert from 'node:assert/strict';
import { momentoInicio, momentoFin, yaEmpezo, yaTermino } from '../src/utils/horarioPartido.js';

const partido = { fecha: new Date('2026-12-20T15:00:00Z'), hora: '20:00' };

test('el partido de las 20:00 arranca a las 20:00 de Argentina (23:00 UTC), sin importar la zona del servidor', () => {
  assert.equal(momentoInicio(partido).toISOString(), '2026-12-20T23:00:00.000Z');
});

test('el partido termina 90 minutos después de empezar', () => {
  assert.equal(momentoFin(partido).toISOString(), '2026-12-21T00:30:00.000Z');
});

test('yaEmpezo y yaTermino respetan el horario argentino', () => {
  const a_las_18_ARG = new Date('2026-12-20T21:00:00Z');
  const a_las_21_ARG = new Date('2026-12-21T00:00:00Z');
  const a_las_22_ARG = new Date('2026-12-21T01:00:00Z');

  assert.equal(yaEmpezo(partido, a_las_18_ARG), false);
  assert.equal(yaEmpezo(partido, a_las_21_ARG), true);
  assert.equal(yaTermino(partido, a_las_21_ARG), false);
  assert.equal(yaTermino(partido, a_las_22_ARG), true);
});
