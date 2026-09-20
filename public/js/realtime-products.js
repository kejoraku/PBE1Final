const socket = io();
const form = document.getElementById('product-form');
const container = document.getElementById('products-container');

function renderProducts(products) {
  container.innerHTML = products.map((product) => `
    <article class="card" data-product-id="${product._id}">
      <h3>${product.title}</h3>
      <p>${product.description}</p>
      <p>$ ${product.price} | Stock: ${product.stock}</p>
      <p class="muted">${product.category} | Código: ${product.code}</p>
      <div class="actions">
        <button type="button" data-action="edit">Editar</button>
        <button type="button" data-action="delete">Eliminar</button>
      </div>
    </article>
  `).join('');
}

socket.on('productsUpdated', renderProducts);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.price = Number(data.price);
  data.stock = Number(data.stock);
  data.status = data.stock > 0;

  const response = await fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (response.ok) form.reset();
});

container.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const card = button.closest('[data-product-id]');
  const productId = card.dataset.productId;
  if (button.dataset.action === 'delete') {
    await fetch(`/api/products/${productId}`, { method: 'DELETE' });
    return;
  }

  const title = window.prompt('Nuevo título', card.querySelector('h3').textContent);
  if (!title) return;
  await fetch(`/api/products/${productId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title })
  });
});
