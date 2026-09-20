require('dotenv').config();

const express = require('express');
const http = require('http');
const path = require('path');
const { engine } = require('express-handlebars');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const Product = require('./models/product.model');
const Cart = require('./models/cart.model');
const productsRouter = require('./routes/products.router');
const cartsRouter = require('./routes/carts.router');
const viewsRouter = require('./routes/views.router');
const runtime = require('./storage/runtime');

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer);
const port = process.env.PORT || 8080;
const mongoUri = process.env.MONGODB_URI || 'mongodb+srv://raanidg_db_user:eYpSvufxXMmaCRyF@cluster0.0t9iugl.mongodb.net/ecommerce?retryWrites=true&w=majority&appName=Cluster0';

let databaseReady = false;

const memoryProducts = runtime.memoryProducts;
const memoryCarts = runtime.memoryCarts;

app.engine('hbs', engine({
  extname: '.hbs',
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, 'views', 'layouts'),
  helpers: {
    eq: (a, b) => a === b
  }
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => res.redirect('/products'));
app.use('/api/products', productsRouter);
app.use('/api/carts', cartsRouter);
app.use('/', viewsRouter);
app.set('io', io);

io.on('connection', async (socket) => {
  const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
  const products = await activeProductModel.find({});
  socket.emit('productsUpdated', products);
});

async function seedProducts() {
  const activeProductModel = runtime.useMemoryStore() ? memoryProducts : Product;
  const count = await activeProductModel.countDocuments();
  if (count > 0) return;

  const products = [
    { title: 'Notebook 14', description: 'Notebook ligera para trabajo diario', code: 'NB14', price: 850000, status: true, stock: 12, category: 'Tecnología', thumbnails: ['notebook.jpg'] },
    { title: 'Mouse Inalámbrico', description: 'Mouse ergonómico de alta precisión', code: 'MS01', price: 34000, status: true, stock: 30, category: 'Accesorios', thumbnails: ['mouse.jpg'] },
    { title: 'Teclado Mecánico', description: 'Teclado con switches azules', code: 'TKM1', price: 76000, status: true, stock: 15, category: 'Accesorios', thumbnails: ['teclado.jpg'] },
    { title: 'Monitor 24"', description: 'Monitor Full HD de 24 pulgadas', code: 'MN24', price: 210000, status: false, stock: 0, category: 'Tecnología', thumbnails: ['monitor.jpg'] },
    { title: 'Auriculares', description: 'Auriculares con cancelación de ruido', code: 'AU01', price: 120000, status: true, stock: 8, category: 'Audio', thumbnails: ['auriculares.jpg'] }
  ];

  if (runtime.useMemoryStore()) {
    await activeProductModel.insertMany(products);
  } else {
    await Product.insertMany(products);
  }
}

async function connectToDatabase() {
  mongoose.set('strictQuery', false);
  try {
    await mongoose.connect(mongoUri);
    await seedProducts();
    databaseReady = true;
    runtime.setUseMemoryStore(false);
  } catch (error) {
    console.warn('MongoDB no disponible, usando almacenamiento en memoria:', error.message);
    runtime.setUseMemoryStore(true);
    databaseReady = true;
    await seedProducts();
  }
}

if (require.main === module) {
  connectToDatabase()
    .then(() => {
      httpServer.listen(port, () => {
        console.log(`Servidor escuchando en http://localhost:${port}`);
      });
    })
    .catch((error) => {
      console.error('No se pudo conectar a MongoDB:', error.message);
      process.exit(1);
    });
}

module.exports = { app, connectToDatabase, seedProducts, Cart, Product, memoryProducts, memoryCarts, useMemoryStore: runtime.useMemoryStore };
