import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rutaSegura } from '../src/utils/redireccion.js';

test('acepta rutas internas', () => {
  assert.equal(rutaSegura('/partidos/123'), '/partidos/123');
  assert.equal(rutaSegura('/'), '/');
});

test('rechaza destinos externos y usa el valor por defecto', () => {
  for (const ruta of ['https://malicioso.com', '//malicioso.com', '/\\malicioso.com', 'javascript:alert(1)', '', undefined, ['/a']]) {
    assert.equal(rutaSegura(ruta), '/', `debería rechazar ${ruta}`);
  }
});
