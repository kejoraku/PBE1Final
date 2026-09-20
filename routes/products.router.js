const express = require('express');
const Product = require('../models/product.model');
const { buildPaginationResponse } = require('../utils/pagination');
const runtime = require('../storage/runtime');
const { memoryProducts } = runtime;

const router = express.Router();

async function emitProducts(req) {
  const io = req.app.get('io');
  if (!io) return;

  const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
  const products = await activeProductModel.find({});
  io.emit('productsUpdated', products);
}

router.get('/', async (req, res) => {
  try {
    const { limit = 10, page = 1, sort, query } = req.query;
    const parsedLimit = Number(limit) > 0 ? Number(limit) : 10;
    const parsedPage = Number(page) > 0 ? Number(page) : 1;
    const baseUrl = `${req.protocol}://${req.get('host')}${req.originalUrl.split('?')[0]}`;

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

    const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
    let criteria = activeProductModel.find(filter);

    if (sort === 'asc') {
      criteria = criteria.sort({ price: 1 });
    } else if (sort === 'desc') {
      criteria = criteria.sort({ price: -1 });
    }

    const totalDocs = await activeProductModel.countDocuments(filter);
    const docs = await criteria.skip((parsedPage - 1) * parsedLimit).limit(parsedLimit);

    const response = buildPaginationResponse({
      docs,
      limit: parsedLimit,
      page: parsedPage,
      totalDocs,
      baseUrl,
      query: { ...req.query, limit: parsedLimit, page: parsedPage }
    });

    res.json(response);
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.get('/:pid', async (req, res) => {
  try {
    const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
    const product = await activeProductModel.findById(req.params.pid);
    if (!product) {
      return res.status(404).json({ status: 'error', error: 'Producto no encontrado' });
    }
    res.json({ status: 'success', payload: product });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
    const product = await activeProductModel.create(req.body);
    await emitProducts(req);
    res.status(201).json({ status: 'success', payload: product });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.put('/:pid', async (req, res) => {
  try {
    const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
    const product = await activeProductModel.findByIdAndUpdate(req.params.pid, req.body, { new: true });
    if (!product) {
      return res.status(404).json({ status: 'error', error: 'Producto no encontrado' });
    }
    await emitProducts(req);
    res.json({ status: 'success', payload: product });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

router.delete('/:pid', async (req, res) => {
  try {
    const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
    const product = await activeProductModel.findByIdAndDelete(req.params.pid);
    if (!product) {
      return res.status(404).json({ status: 'error', error: 'Producto no encontrado' });
    }
    await emitProducts(req);
    res.json({ status: 'success', payload: product });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});

module.exports = router;
