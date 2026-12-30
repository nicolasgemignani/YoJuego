import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flash, leerFlash, COOKIE_FLASH } from '../src/middlewares/flash.js';

// req y res falsos: anotan qué cookies se setean y se borran
const armar = (cookies = {}) => {
  const req = { cookies };
  const res = {
    locals: {},
    seteadas: [],
    borradas: [],
    renderizadas: [],
    cookie(nombre, valor, opciones) { this.seteadas.push({ nombre, valor, opciones }); },
    clearCookie(nombre, opciones) { this.borradas.push({ nombre, opciones }); },
    render(vista) { this.renderizadas.push(vista); },
  };
  let siguio = false;
  flash(req, res, () => { siguio = true; });
  assert.ok(siguio, 'el middleware tiene que llamar a next()');
  return res;
};

const cookieDe = (tipo, texto) => ({ [COOKIE_FLASH]: JSON.stringify({ tipo, texto }) });

test('res.flash guarda el aviso en una cookie httpOnly y sameSite lax', () => {
  const res = armar();
  res.flash('exito', '¡Te anotaste!');
  assert.equal(res.seteadas.length, 1);
  const { nombre, valor, opciones } = res.seteadas[0];
  assert.equal(nombre, COOKIE_FLASH);
  assert.deepEqual(leerFlash(valor), { exito: '¡Te anotaste!' });
  assert.equal(opciones.httpOnly, true);
  assert.equal(opciones.sameSite, 'lax');
  assert.ok(opciones.maxAge > 0);
});

test('la cookie lleva secure solo en producción', (t) => {
  const anterior = process.env.NODE_ENV;
  t.after(() => { process.env.NODE_ENV = anterior; });

  process.env.NODE_ENV = 'production';
  const enProduccion = armar();
  enProduccion.flash('error', 'x');
  assert.equal(enProduccion.seteadas[0].opciones.secure, true);

  process.env.NODE_ENV = 'development';
  const enDesarrollo = armar();
  enDesarrollo.flash('error', 'x');
  assert.equal(enDesarrollo.seteadas[0].opciones.secure, false);
});

test('la request siguiente recibe el aviso en res.locals.flash', () => {
  const res = armar(cookieDe('error', 'El partido ya empezó.'));
  assert.deepEqual(res.locals.flash, { error: 'El partido ya empezó.' });
});

test('un render borra la cookie, así el aviso se ve una sola vez', () => {
  const res = armar(cookieDe('exito', 'Listo.'));
  res.render('web/home');
  assert.deepEqual(res.borradas.map(b => b.nombre), [COOKIE_FLASH]);
  assert.deepEqual(res.renderizadas, ['web/home']);
});

test('un redirect no borra la cookie: el aviso espera a la página siguiente', () => {
  const res = armar(cookieDe('exito', 'Gracias por votar.'));
  // Por ejemplo checkVotoPendiente, que redirige sin renderizar
  assert.equal(res.borradas.length, 0);
});

test('si la misma request deja un aviso nuevo y renderiza, no se borra el nuevo', () => {
  const res = armar(cookieDe('exito', 'Viejo.'));
  res.flash('error', 'Nuevo.');
  res.render('web/home');
  assert.equal(res.borradas.length, 0);
});

test('sin cookie no hay aviso y el render no borra nada', () => {
  const res = armar();
  assert.equal(res.locals.flash, null);
  res.render('web/home');
  assert.equal(res.borradas.length, 0);
});

test('una cookie rota o con un tipo desconocido se ignora', () => {
  assert.equal(leerFlash('no es json'), null);
  assert.equal(leerFlash(JSON.stringify({ tipo: 'admin', texto: 'hola' })), null);
  assert.equal(leerFlash(JSON.stringify({ tipo: 'error' })), null);
  assert.equal(leerFlash(undefined), null);
  assert.equal(armar({ [COOKIE_FLASH]: '{roto' }).locals.flash, null);
});

test('res.flash rechaza un tipo desconocido', () => {
  const res = armar();
  assert.throws(() => res.flash('warning', 'x'), /Tipo de aviso desconocido/);
});
