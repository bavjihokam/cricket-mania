import { MongoClient, ObjectId } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "cricket_mania";

// Serverless-friendly pooling: keep a small pool, drop idle sockets quickly, and
// fail fast instead of letting a stale socket hang the whole function for minutes.
const clientOptions = {
  maxPoolSize: 10,
  minPoolSize: 0,
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 25000,
  maxIdleTimeMS: 30000,
  waitQueueTimeoutMS: 5000,
  retryWrites: true,
  retryReads: true,
};

function createClientPromise() {
  if (!uri) {
    throw new Error("Missing MONGODB_URI environment variable");
  }
  return new MongoClient(uri, clientOptions).connect();
}

function getClientPromise() {
  const globalRef = globalThis;
  if (!globalRef.__cmMongoClientPromise) {
    // If a connection attempt fails, clear it so the next request can retry
    // instead of reusing a rejected promise forever.
    globalRef.__cmMongoClientPromise = createClientPromise().catch((err) => {
      globalRef.__cmMongoClientPromise = null;
      throw err;
    });
  }
  return globalRef.__cmMongoClientPromise;
}

export function getMongoClient() {
  return getClientPromise();
}

export async function getDb() {
  return (await getClientPromise()).db(dbName);
}

/**
 * Executes work inside a MongoDB multi-document transaction when supported
 * by the deployment (Atlas replica sets / sharded clusters). Falls back
 * safely to executing without a session only if standalone MongoDB reports
 * transaction unsupported (code 20 / IllegalOperation).
 */
export async function withTransaction(workFn) {
  const mongoClient = await getMongoClient();
  const db = mongoClient.db(dbName);
  const session = mongoClient.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(db, session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || "");
    if (
      err?.code === 20 ||
      msg.includes("Transaction numbers are only allowed on a replica set") ||
      msg.includes("Transaction unsupported")
    ) {
      return await workFn(db, undefined);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export function toObjectId(id) {
  if (!id) return null;
  if (id instanceof ObjectId) return id;
  if (typeof id === "string" && ObjectId.isValid(id) && String(new ObjectId(id)) === id) {
    return new ObjectId(id);
  }
  return null;
}

/**
 * Recursively converts MongoDB ObjectId and Date instances into plain
 * serializable values safe for passing from Server Components / Actions
 * to React Client Components.
 */
export function serializeDoc(doc) {
  if (doc === null || doc === undefined) return doc;
  if (doc instanceof ObjectId) return doc.toString();
  if (doc instanceof Date) return doc.toISOString();
  if (Array.isArray(doc)) return doc.map(serializeDoc);
  if (typeof doc === "object") {
    const out = {};
    for (const [key, val] of Object.entries(doc)) {
      if (val === undefined) continue;
      out[key] = serializeDoc(val);
    }
    return out;
  }
  return doc;
}
