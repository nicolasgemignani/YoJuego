import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REGLAS, cupoTitulares, cupoListaDeEspera, puntosDeMedalla, esMedallaValida, rangoSegunPuntos
} from '../src/config/reglas.js';

// Recorre REGLAS y devuelve la ruta de cada objeto o array que encuentra, incluido el de arriba.
const objetosAdentro = (valor, ruta = 'REGLAS') =>
  valor && typeof valor === 'object'
    ? [[ruta, valor], ...Object.entries(valor).flatMap(([k, v]) => objetosAdentro(v, `${ruta}.${k}`))]
    : [];

test('REGLAS está congelado en todos los niveles, no solo en el primero', () => {
  const objetos = objetosAdentro(REGLAS);
  // REGLAS, medallas, sus 3 medallas, rangos y sus 3 rangos
  assert.ok(objetos.length >= 9, `solo encontré ${objetos.length} objetos`);
  for (const [ruta, objeto] of objetos) {
    assert.ok(Object.isFrozen(objeto), `${ruta} no está congelado`);
  }
});

test('modificar REGLAS tira error en vez de cambiar el valor sin avisar', () => {
  // Los módulos ES corren en modo estricto: escribir en un objeto congelado tira TypeError
  assert.throws(() => { REGLAS.maxMedallasPorVotacion = 3; }, TypeError);
  assert.throws(() => { REGLAS.medallas.jugadorPartido.rangoPuntos = 1000; }, TypeError);
  assert.throws(() => { REGLAS.medallas.nueva = { honor: 1 }; }, TypeError);
  assert.throws(() => { REGLAS.rangos[0].desde = 0; }, TypeError);
  assert.throws(() => { REGLAS.rangos.push({ nombre: 'Diamante', desde: 999 }); }, TypeError);
  assert.equal(REGLAS.maxMedallasPorVotacion, 2);
  assert.equal(REGLAS.medallas.jugadorPartido.rangoPuntos, 10);
  assert.equal(REGLAS.rangos[0].desde, 300);
});

test('los rangos están ordenados de mayor a menor y el último arranca en 0', () => {
  const desde = REGLAS.rangos.map(r => r.desde);
  assert.deepEqual(desde, [...desde].sort((a, b) => b - a));
  assert.equal(desde.at(-1), 0);
});

test('rangoSegunPuntos, con puntos negativos, devuelve el rango más bajo', () => {
  assert.equal(rangoSegunPuntos(-5), 'Bronce');
});

test('cupos por tipo de cancha', () => {
  assert.equal(cupoTitulares(5), 10);
  assert.equal(cupoListaDeEspera(5), 5);
  assert.equal(cupoTitulares(11), 22);
  assert.equal(cupoListaDeEspera(11), 11);
});

test('puntosDeMedalla no encuentra nada heredado de Object', () => {
  for (const tipo of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'salto', '', undefined, null, 1]) {
    assert.equal(puntosDeMedalla(tipo), null, String(tipo));
    assert.equal(esMedallaValida(tipo), false, String(tipo));
  }
  for (const tipo of ['jugadorPartido', 'actitudEsfuerzo', 'buenCompanero']) {
    assert.equal(esMedallaValida(tipo), true, tipo);
  }
});
