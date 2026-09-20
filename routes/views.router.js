const express = require('express');
const Product = require('../models/product.model');
const Cart = require('../models/cart.model');
const runtime = require('../storage/runtime');
const { memoryProducts, memoryCarts } = runtime;

const router = express.Router();

router.get('/products', async (req, res) => {
  try {
    const { limit = 10, page = 1, sort, query } = req.query;
    const parsedLimit = Number(limit) || 10;
    const parsedPage = Number(page) || 1;

    const filter = {};
    if (query) {
      const normalizedQuery = query.toLowerCase();
      if (normalizedQuery === 'available' || normalizedQuery === 'disponible') {
        filter.stock = { $gt: 0 };
      } else if (normalizedQuery === 'unavailable' || normalizedQuery === 'no-disponible') {
        filter.stock = { $lte: 0 };
      } else {
        filter.category = { $regex: normalizedQuery, $options: 'i' };
      }
    }

    const isMemory = runtime.useMemoryStore();
    const activeProductModel = isMemory ? memoryProducts : Product;
    
    let criteria = activeProductModel.find(filter);
    if (sort === 'asc') criteria = criteria.sort({ price: 1 });
    if (sort === 'desc') criteria = criteria.sort({ price: -1 });

    const totalDocs = await activeProductModel.countDocuments(filter);
    
    // CORRECCIÓN: Si usa Mongo, aplicamos .lean() para transformar a objetos planos JS
    let products;
    if (isMemory) {
      products = await criteria.skip((parsedPage - 1) * parsedLimit).limit(parsedLimit);
    } else {
      products = await criteria.skip((parsedPage - 1) * parsedLimit).limit(parsedLimit).lean();
    }

    const totalPages = Math.max(1, Math.ceil(totalDocs / parsedLimit));

    res.render('products', {
      products,
      pagination: {
        page: parsedPage,
        totalPages,
        hasPrevPage: parsedPage > 1,
        hasNextPage: parsedPage < totalPages,
        prevPage: parsedPage > 1 ? parsedPage - 1 : null,
        nextPage: parsedPage < totalPages ? parsedPage + 1 : null,
        limit: parsedLimit,
        sort,
        query
      }
    });
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.get('/products/:pid', async (req, res) => {
  try {
    const isMemory = runtime.useMemoryStore();
    const activeProductModel = isMemory ? memoryProducts : Product;
    
    // CORRECCIÓN: Aplicamos .lean() si la consulta va a MongoDB
    let product;
    if (isMemory) {
      product = await activeProductModel.findById(req.params.pid);
    } else {
      product = await activeProductModel.findById(req.params.pid).lean();
    }

    if (!product) {
      return res.status(404).send('Producto no encontrado');
    }
    res.render('product-detail', { product });
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.get('/realtimeproducts', async (req, res) => {
  try {
    const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
    const products = await activeProductModel.find({});
    res.render('realtime-products', { products });
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.get('/carts/:cid', async (req, res) => {
  try {
    const isMemory = runtime.useMemoryStore();
    const activeCartModel = isMemory ? memoryCarts : Cart;
    const cart = await activeCartModel.findById(req.params.cid);
    if (!cart) {
      return res.status(404).send('Carrito no encontrado');
    }

    let viewCart;
    if (isMemory) {
      viewCart = {
        ...cart,
        products: cart.products.map((item) => ({
          ...item,
          product: memoryProducts.items.find((product) => String(product._id) === String(item.product)) || item.product
        }))
      };
    } else {
      // CORRECCIÓN: Hacemos el populate y luego usamos .lean() para limpiar todo el objeto
      const populatedCart = await cart.populate('products.product');
      viewCart = populatedCart.toObject(); // .toObject() limpia las propiedades internas de Mongoose
    }

    res.render('cart', { cart: viewCart });
  } catch (error) {
    res.status(500).send(error.message);
  }
});

module.exports = router;
