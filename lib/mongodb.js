import { MongoClient, ObjectId } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "cricket_mania";

let client;
let clientPromise;

function initClientPromise() {
  if (!uri) {
    throw new Error("Missing MONGODB_URI environment variable");
  }

  const options = {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 30000,
  };

  if (process.env.NODE_ENV === "development") {
    if (!global._cricketManiaMongoClientPromise) {
      client = new MongoClient(uri, options);
      global._cricketManiaMongoClientPromise = client.connect();
    }
    return global._cricketManiaMongoClientPromise;
  }

  if (!clientPromise) {
    client = new MongoClient(uri, options);
    clientPromise = client.connect();
  }
  return clientPromise;
}

export function getMongoClient() {
  return initClientPromise();
}

export async function getDb() {
  const mongoClient = await getMongoClient();
  return mongoClient.db(dbName);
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
      msg.includes("does not support transactions")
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

const defaultPromise = uri ? initClientPromise() : null;
export default defaultPromise;
