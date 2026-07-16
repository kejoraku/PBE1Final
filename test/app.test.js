const test = require('node:test');
const assert = require('node:assert/strict');
const { app, connectToDatabase } = require('../app');

let server;

test('GET /api/products devuelve paginación', async () => {
  await connectToDatabase();

  server = app.listen(0);
  const port = server.address().port;
  const response = await fetch(`http://127.0.0.1:${port}/api/products?limit=2&page=1`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, 'success');
  assert.ok(Array.isArray(body.payload));
  assert.ok(body.totalPages >= 1);
  server.close();
});

test('GET /api/carts/:cid devuelve productos poblados', async () => {
  await connectToDatabase();

  server = app.listen(0);
  const port = server.address().port;

  const productResponse = await fetch(`http://127.0.0.1:${port}/api/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Producto prueba',
      description: 'Producto de prueba para carrito',
      code: 'PRUEBA-001',
      price: 9999,
      status: true,
      stock: 5,
      category: 'Prueba',
      thumbnails: []
    })
  });
  const productBody = await productResponse.json();

  const cartResponse = await fetch(`http://127.0.0.1:${port}/api/carts`, { method: 'POST' });
  const cartBody = await cartResponse.json();

  const addToCartResponse = await fetch(`http://127.0.0.1:${port}/api/carts/${cartBody.payload._id}/products/${productBody.payload._id}`, { method: 'POST' });
  assert.equal(addToCartResponse.status, 200);

  const cartDetailResponse = await fetch(`http://127.0.0.1:${port}/api/carts/${cartBody.payload._id}`);
  const cartDetailBody = await cartDetailResponse.json();

  assert.equal(cartDetailResponse.status, 200);
  assert.equal(cartDetailBody.status, 'success');
  assert.ok(cartDetailBody.payload.products[0].product && typeof cartDetailBody.payload.products[0].product === 'object');
  assert.equal(cartDetailBody.payload.products[0].product.title, 'Producto prueba');

  server.close();
});
