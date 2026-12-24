import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarCedula } from '../src/lib/formato';
import { interpretarCategoriaProducto } from '../src/lib/inventario';
import { construirLineasVenta, resolverStockEdicion } from '../src/lib/reglas-venta';
import { calcularVencimientoSeparado, validarMontoAbono } from '../src/lib/separados';

const MAX_ENTERO = 2_147_483_647;

const productoBase = {
  id: 1,
  nombre: 'Bolso de cuero',
  precioVenta: 90_000,
  costo: 42_000,
  stock: 5,
  activo: true,
};

test('normalizarCedula deja solo dígitos', () => {
  assert.equal(normalizarCedula('1.020.304.050'), '1020304050');
  assert.equal(normalizarCedula('  C.C. 1.020.304.050 '), '1020304050');
  assert.equal(normalizarCedula('abc-123'), '123');
  assert.equal(normalizarCedula('sin numeros'), '');
});

test('interpretarCategoriaProducto acepta categoría existente o nueva válida', () => {
  assert.deepEqual(interpretarCategoriaProducto('12', ''), {
    ok: true,
    categoria: { tipo: 'existente', id: 12 },
  });
  assert.deepEqual(interpretarCategoriaProducto('nueva', '  Bolsos de cuero  '), {
    ok: true,
    categoria: { tipo: 'nueva', nombre: 'Bolsos de cuero' },
  });

  const vacia = interpretarCategoriaProducto('nueva', '   ');
  assert.equal(vacia.ok, false);
  if (!vacia.ok) assert.match(vacia.errores.categoriaNueva ?? '', /Ingresa el nombre/);

  const larga = interpretarCategoriaProducto('nueva', 'a'.repeat(101));
  assert.equal(larga.ok, false);
  if (!larga.ok) assert.match(larga.errores.categoriaNueva ?? '', /demasiado largo/);

  for (const invalida of ['', '0', 'abc', '-4', '99999999999']) {
    const resultado = interpretarCategoriaProducto(invalida, '');
    assert.equal(resultado.ok, false);
    if (!resultado.ok) assert.match(resultado.errores.categoriaId ?? '', /categoría válida/);
  }
});

test('calcularVencimientoSeparado vence a las 23:59:59.999 de Bogotá del día 30', () => {
  const creado = new Date('2026-01-10T15:00:00.000Z');
  assert.equal(
    calcularVencimientoSeparado(creado).toISOString(),
    '2026-02-10T04:59:59.999Z',
  );
  const creadoDeNocheBogota = new Date('2026-01-11T03:00:00.000Z');
  assert.equal(
    calcularVencimientoSeparado(creadoDeNocheBogota).toISOString(),
    '2026-02-10T04:59:59.999Z',
  );
});

test('validarMontoAbono exige saldar todo en el tercer abono', () => {
  assert.match(
    validarMontoAbono({ siguienteAbono: 3, saldoActual: 100_000, monto: 50_000 }) ?? '',
    /tercer abono/,
  );
  assert.equal(
    validarMontoAbono({ siguienteAbono: 3, saldoActual: 100_000, monto: 100_000 }),
    null,
  );
  assert.equal(
    validarMontoAbono({ siguienteAbono: 2, saldoActual: 100_000, monto: 25_000 }),
    null,
  );
  assert.match(
    validarMontoAbono({ siguienteAbono: 2, saldoActual: 100_000, monto: 150_000 }) ?? '',
    /no puede superar el saldo/,
  );
});

test('construirLineasVenta calcula precios, costo y stock', () => {
  const resultado = construirLineasVenta(
    [{ productoId: 1, cantidad: 2 }],
    [productoBase],
    MAX_ENTERO,
    'Total demasiado alto.',
  );
  assert.equal(resultado.ok, true);
  if (!resultado.ok) return;
  assert.equal(resultado.subtotal, 180_000);
  assert.deepEqual(resultado.lineas, [
    {
      productoId: 1,
      nombre: 'Bolso de cuero',
      cantidad: 2,
      precioUnitario: 90_000,
      costoUnitario: 42_000,
      subtotal: 180_000,
    },
  ]);
});

test('construirLineasVenta rechaza stock insuficiente, producto inactivo o total alto', () => {
  const sinStock = construirLineasVenta(
    [{ productoId: 1, cantidad: 6 }],
    [productoBase],
    MAX_ENTERO,
    'Total demasiado alto.',
  );
  assert.equal(sinStock.ok, false);
  if (!sinStock.ok) assert.match(sinStock.error, /No hay stock suficiente/);

  const inactivo = construirLineasVenta(
    [{ productoId: 1, cantidad: 1 }],
    [{ ...productoBase, activo: false }],
    MAX_ENTERO,
    'Total demasiado alto.',
  );
  assert.equal(inactivo.ok, false);
  if (!inactivo.ok) assert.match(inactivo.error, /ya no está disponible/);

  const totalAlto = construirLineasVenta(
    [{ productoId: 1, cantidad: 2 }],
    [{ ...productoBase, stock: 10, precioVenta: 1_500_000_000 }],
    MAX_ENTERO,
    'Total demasiado alto.',
  );
  assert.equal(totalAlto.ok, false);
  if (!totalAlto.ok) assert.equal(totalAlto.error, 'Total demasiado alto.');
});

test('resolverStockEdicion no toca el stock si el usuario no lo cambió', () => {
  assert.deepEqual(
    resolverStockEdicion({ stockEnviado: 10, stockOriginal: 10, stockActual: 9 }),
    { ok: true, actualizarStock: false },
  );
  assert.deepEqual(
    resolverStockEdicion({ stockEnviado: 12, stockOriginal: 10, stockActual: 10 }),
    { ok: true, actualizarStock: true },
  );
  const conflicto = resolverStockEdicion({
    stockEnviado: 12,
    stockOriginal: 10,
    stockActual: 9,
  });
  assert.equal(conflicto.ok, false);
  if (!conflicto.ok) assert.match(conflicto.error, /El stock cambió/);
});
