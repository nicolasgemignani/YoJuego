import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { AppError, NoEncontrado, ReglaDeNegocio, SinPermiso, mensajeParaUsuario } from '../src/errors.js';

test('cada subclase trae su status y sigue siendo un AppError', () => {
  const casos = [
    [new NoEncontrado('No está.'), 404, 'NoEncontrado'],
    [new ReglaDeNegocio('No se puede.'), 409, 'ReglaDeNegocio'],
    [new SinPermiso('No te toca.'), 403, 'SinPermiso'],
  ];
  for (const [error, status, nombre] of casos) {
    assert.ok(error instanceof AppError);
    assert.ok(error instanceof Error);
    assert.equal(error.status, status);
    assert.equal(error.name, nombre);
  }
});

test('guarda el error original en cause', () => {
  const original = new Error('VersionError');
  const error = new ReglaDeNegocio('Probá de nuevo.', { cause: original });
  assert.equal(error.cause, original);
});

test('un error nuestro deja pasar su mensaje y no va al log', (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const mensaje = mensajeParaUsuario(new ReglaDeNegocio('El partido ya empezó.'), 'Genérico');
  assert.equal(mensaje, 'El partido ya empezó.');
  assert.equal(log.mock.callCount(), 0);
});

test('un error inesperado muestra el texto genérico y va al log', (t) => {
  const log = t.mock.method(console, 'error', () => {});
  // El mismo error que tira Mongoose con /partidos/hola
  const castError = new mongoose.Error.CastError('ObjectId', 'hola', '_id');
  const mensaje = mensajeParaUsuario(castError, 'Genérico');
  assert.equal(mensaje, 'Genérico');
  assert.doesNotMatch(mensaje, /Cast to ObjectId/);
  assert.equal(log.mock.callCount(), 1);
  assert.equal(log.mock.calls[0].arguments[1], castError);
});
