import mongoose from 'mongoose';

let connectingPromise = null;

export async function connectMongo(uri) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectingPromise) return connectingPromise;

  connectingPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 8000,
    })
    .then((conn) => {
      console.log('[db] connected to MongoDB');
      return conn.connection;
    })
    .catch((err) => {
      connectingPromise = null;
      console.error('[db] connection failed:', err.message);
      throw err;
    });

  return connectingPromise;
}

export default { connectMongo };
