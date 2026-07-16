const MemoryStore = require('./memory-store');

const state = {
  useMemoryStore: false,
  memoryProducts: new MemoryStore([]),
  memoryCarts: new MemoryStore([])
};

const memoryProducts = state.memoryProducts;
const memoryCarts = state.memoryCarts;

function setUseMemoryStore(value) {
  state.useMemoryStore = value;
}

function useMemoryStore() {
  return state.useMemoryStore;
}

function getProductStore() {
  return state.useMemoryStore ? state.memoryProducts : require('../models/product.model');
}

function getCartStore() {
  return state.useMemoryStore ? state.memoryCarts : require('../models/cart.model');
}

module.exports = {
  state,
  setUseMemoryStore,
  useMemoryStore,
  memoryProducts,
  memoryCarts,
  getProductStore,
  getCartStore
};
