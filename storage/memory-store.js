class MemoryQuery {
  constructor(store, filter) {
    this.store = store;
    this.filter = filter;
    this.items = store.filterItems(filter);
  }

  sort(sortObj) {
    const entries = Object.entries(sortObj);
    this.items = [...this.items].sort((a, b) => {
      for (const [key, order] of entries) {
        const aValue = a[key];
        const bValue = b[key];
        if (aValue < bValue) return order === -1 ? -1 : 1;
        if (aValue > bValue) return order === -1 ? 1 : -1;
      }
      return 0;
    });
    return this;
  }

  skip(value) {
    this.items = this.items.slice(Number(value) || 0);
    return this;
  }

  limit(value) {
    const count = Number(value) || this.items.length;
    this.items = this.items.slice(0, count);
    return this;
  }

  then(resolve, reject) {
    return Promise.resolve(this.items).then(resolve, reject);
  }

  catch(reject) {
    return Promise.resolve(this.items).catch(reject);
  }
}

class MemoryStore {
  constructor(initialItems = []) {
    this.items = initialItems.map((item, index) => this.hydrate({ ...item, _id: item._id || String(index + 1) }));
  }

  hydrate(item) {
    if (!item || typeof item !== 'object') return item;
    if (!item.save) {
      const store = this;
      item.save = async () => {
        const index = store.items.findIndex((entry) => entry._id === item._id);
        if (index >= 0) {
          store.items[index] = { ...item };
        }
      };
    }
    return item;
  }

  async countDocuments(filter = {}) {
    return this.filterItems(filter).length;
  }

  find(filter = {}) {
    return new MemoryQuery(this, filter);
  }

  async findById(id) {
    const item = this.items.find((entry) => entry._id === id) || null;
    return item ? this.hydrate(item) : null;
  }

  async findByIdAndUpdate(id, update, options = {}) {
    const index = this.items.findIndex((item) => item._id === id);
    if (index === -1) return null;
    this.items[index] = this.hydrate({ ...this.items[index], ...update, _id: id });
    return this.items[index];
  }

  async findByIdAndDelete(id) {
    const index = this.items.findIndex((item) => item._id === id);
    if (index === -1) return null;
    const [deleted] = this.items.splice(index, 1);
    return deleted;
  }

  async create(payload) {
    const item = this.hydrate({ ...payload, _id: payload._id || String(this.items.length + 1) });
    this.items.push(item);
    return item;
  }

  async insertMany(items) {
    const saved = items.map((item, index) => this.hydrate({ ...item, _id: item._id || String(this.items.length + index + 1) }));
    this.items.push(...saved);
    return saved;
  }

  filterItems(filter) {
    return this.items.filter((item) => this.matchesFilter(item, filter));
  }

  matchesFilter(item, filter) {
    return Object.entries(filter).every(([key, value]) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        if ('$gt' in value) return item[key] > value.$gt;
        if ('$lte' in value) return item[key] <= value.$lte;
        if ('$regex' in value) return new RegExp(value.$regex, value.$options || 'i').test(item[key]);
        return item[key] === value;
      }
      return item[key] === value;
    });
  }
}

module.exports = MemoryStore;
