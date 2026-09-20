const express = require('express');
const Cart = require('../models/cart.model');
const Product = require('../models/product.model');
const runtime = require('../storage/runtime');
const { memoryProducts, memoryCarts } = runtime;

const router = express.Router();

function normalizeProductReference(productRef) {
  if (!productRef) return null;
  if (typeof productRef === 'object' && productRef !== null) {
    return productRef._id || productRef;
  }
  return productRef;
}

function isSameProductReference(productRef, pid) {
  return String(normalizeProductReference(productRef)) === String(pid);
}

function buildCartPayload(cart) {
  if (!cart) return null;
  if (!runtime.useMemoryStore()) {
    return cart;
  }

  return {
    ...cart,
    products: cart.products.map((item) => ({
      ...item,
      product: memoryProducts.items.find((product) => String(product._id) === String(normalizeProductReference(item.product))) || item.product
    }))
  };
}

router.post('/', async (req, res) => {
  try {
    const activeCartModel = runtime.useMemoryStore() ? memoryCarts : Cart;
    const cart = await activeCartModel.create({ products: [] });
    // CORRECCIÓN: Si es Mongo, convertimos a objeto plano antes de responder
    const payload = runtime.useMemoryStore() ? cart : (cart.toObject ? cart.toObject() : cart);
    res.status(201).json({ status: 'success', payload });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.post('/current', async (req, res) => {
  try {
    const activeCartModel = runtime.useMemoryStore() ? memoryCarts : Cart;
    let cart = await activeCartModel.find({});
    cart = cart[0];

    if (!cart) {
      cart = await activeCartModel.create({ products: [] });
    }

    const payload = runtime.useMemoryStore() ? cart : (cart.toObject ? cart.toObject() : cart);
    res.json({ status: 'success', payload });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.get('/current', async (req, res) => {
  try {
    const activeCartModel = runtime.useMemoryStore() ? memoryCarts : Cart;
    const carts = await activeCartModel.find({});
    const cart = carts[0];

    if (!cart) {
      return res.status(404).json({ status: 'error', error: 'No hay un carrito creado' });
    }

    const payload = runtime.useMemoryStore() ? cart : (cart.toObject ? cart.toObject() : cart);
    res.json({ status: 'success', payload });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.get('/:cid', async (req, res) => {
  try {
    const isMemory = runtime.useMemoryStore();
    
    if (isMemory) {
      const cart = await memoryCarts.findById(req.params.cid);
      if (!cart) {
        return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
      }
      return res.json({ status: 'success', payload: buildCartPayload(cart) });
    } else {
      // CORRECCIÓN: Usamos .lean() directamente en la consulta con el populate integrado
      const cart = await Cart.findById(req.params.cid).populate('products.product').lean();
      if (!cart) {
        return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
      }
      return res.json({ status: 'success', payload: cart });
    }
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.post('/:cid/products/:pid', async (req, res) => {
  try {
    const { cid, pid } = req.params;
    const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
    const product = await activeProductModel.findById(pid);
    if (!product) {
      return res.status(404).json({ status: 'error', error: 'Producto no encontrado' });
    }

    const activeCartModel = runtime.useMemoryStore() ? memoryCarts : Cart;
    let cart = await activeCartModel.findById(cid);
    if (!cart) {
      return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
    }

    const existingItem = cart.products.find((item) => isSameProductReference(item.product, pid));
    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      cart.products.push({ product: pid, quantity: 1 });
    }

    await cart.save();
    const payload = runtime.useMemoryStore() ? cart : cart.toObject();
    res.status(200).json({ status: 'success', payload });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.delete('/:cid/products/:pid', async (req, res) => {
  try {
    const activeCartModel = runtime.useMemoryStore() ? memoryCarts : Cart;
    const cart = await activeCartModel.findById(req.params.cid);
    if (!cart) {
      return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
    }

    cart.products = cart.products.filter((item) => !isSameProductReference(item.product, req.params.pid));
    await cart.save();
    const payload = runtime.useMemoryStore() ? cart : cart.toObject();
    res.json({ status: 'success', payload });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.put('/:cid', async (req, res) => {
  try {
    const isMemory = runtime.useMemoryStore();
    const normalizedProducts = Array.isArray(req.body) ? req.body : (req.body.products || []);
    
    if (isMemory) {
      const cart = await memoryCarts.findByIdAndUpdate(req.params.cid, { products: normalizedProducts }, { new: true });
      if (!cart) {
        return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
      }
      return res.json({ status: 'success', payload: cart });
    } else {
      // CORRECCIÓN: Agregamos .lean() para que devuelva un objeto puro de Mongoose al actualizar
      const cart = await Cart.findByIdAndUpdate(req.params.cid, { products: normalizedProducts }, { new: true }).lean();
      if (!cart) {
        return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
      }
      return res.json({ status: 'success', payload: cart });
    }
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.put('/:cid/products/:pid', async (req, res) => {
  try {
    const { cid, pid } = req.params;
    const { quantity } = req.body;
    const parsedQuantity = Number(quantity);

    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      return res.status(400).json({ status: 'error', error: 'La cantidad debe ser un número entero mayor que cero' });
    }

    const activeCartModel = runtime.useMemoryStore() ? memoryCarts : Cart;
    const cart = await activeCartModel.findById(cid);
    if (!cart) {
      return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
    }

    const item = cart.products.find((entry) => isSameProductReference(entry.product, pid));
    if (!item) {
      return res.status(404).json({ status: 'error', error: 'Producto no encontrado en el carrito' });
    }

    item.quantity = parsedQuantity;
    await cart.save();
    const payload = runtime.useMemoryStore() ? cart : cart.toObject();
    res.json({ status: 'success', payload });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.delete('/:cid', async (req, res) => {
  try {
    const activeCartModel = runtime.useMemoryStore() ? memoryCarts : Cart;
    const cart = await activeCartModel.findById(req.params.cid);
    if (!cart) {
      return res.status(404).json({ status: 'error', error: 'Carrito no encontrado' });
    }

    cart.products = [];
    await cart.save();
    const payload = runtime.useMemoryStore() ? cart : cart.toObject();
    res.json({ status: 'success', payload });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

module.exports = router;
