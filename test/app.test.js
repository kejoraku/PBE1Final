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
      code: `PRUEBA-${Date.now()}`,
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

test('POST /api/carts/current reutiliza el mismo carrito', async () => {
  await connectToDatabase();

  server = app.listen(0);
  const port = server.address().port;
  const firstResponse = await fetch(`http://127.0.0.1:${port}/api/carts/current`, { method: 'POST' });
  const secondResponse = await fetch(`http://127.0.0.1:${port}/api/carts/current`, { method: 'POST' });
  const firstBody = await firstResponse.json();
  const secondBody = await secondResponse.json();

  assert.equal(firstResponse.status, 200);
  assert.equal(secondResponse.status, 200);
  assert.equal(firstBody.payload._id, secondBody.payload._id);
  server.close();
});

test('POST /api/products mantiene el CRUD disponible para realtime', async () => {
  await connectToDatabase();

  server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const code = `REALTIME-${Date.now()}`;
  const createResponse = await fetch(`${baseUrl}/api/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Producto realtime',
      description: 'Producto de prueba',
      code,
      price: 100,
      status: true,
      stock: 1,
      category: 'Prueba',
      thumbnails: []
    })
  });
  const createdBody = await createResponse.json();
  const productId = createdBody.payload._id;

  const updateResponse = await fetch(`${baseUrl}/api/products/${productId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Producto realtime editado' })
  });
  assert.equal(updateResponse.status, 200);

  const deleteResponse = await fetch(`${baseUrl}/api/products/${productId}`, { method: 'DELETE' });
  assert.equal(deleteResponse.status, 200);
  server.close();
});
