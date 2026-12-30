import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarAmbienteSeed, esBaseDeProduccion } from '../src/seeds/protegerSeed.js';

test('con NODE_ENV=production el seed se niega, aunque la base sea la de desarrollo', () => {
  assert.throws(
    () => validarAmbienteSeed({ nodeEnv: 'production', nombreBase: 'YoJuego' }),
    /NODE_ENV=production/
  );
});

test('contra una base que termina en _prod el seed se niega, sin importar mayúsculas', () => {
  for (const nombreBase of ['yojuego_prod', 'YoJuego_PROD', 'otra_Prod']) {
    assert.throws(
      () => validarAmbienteSeed({ nodeEnv: 'development', nombreBase }),
      /base de producción/,
      nombreBase
    );
  }
});

test('en desarrollo y contra YoJuego el seed puede correr', () => {
  assert.doesNotThrow(() => validarAmbienteSeed({ nodeEnv: 'development', nombreBase: 'YoJuego' }));
});

test('sin NODE_ENV se toma como desarrollo, igual que la app', () => {
  assert.doesNotThrow(() => validarAmbienteSeed({ nodeEnv: undefined, nombreBase: 'YoJuego' }));
});

test('la regla es "termina en _prod", no "contiene prod"', () => {
  for (const nombreBase of ['producto', 'prod', 'yojuego_prod_viejo', 'yojuegoprod', 'test']) {
    assert.equal(esBaseDeProduccion(nombreBase), false, nombreBase);
  }
  assert.equal(esBaseDeProduccion(undefined), false);
});
