const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");
const { z } = require("zod");

const app = express();
const port = 8000;
const client = new MongoClient("mongodb://localhost:27017");
let db;

app.use(express.json());

// Schemas
const ViewSchema = z.object({
  source: z.string(),
  url: z.string(),
  visitor: z.string(),
  createdAt: z.coerce.date(),
  meta: z.object({}).passthrough(),
});

const ActionSchema = z.object({
  source: z.string(),
  url: z.string(),
  action: z.string(),
  visitor: z.string(),
  createdAt: z.coerce.date(),
  meta: z.object({}).passthrough(),
});

const GoalSchema = z.object({
  source: z.string(),
  url: z.string(),
  goal: z.string(),
  visitor: z.string(),
  createdAt: z.coerce.date(),
  meta: z.object({}).passthrough(),
});

// Views
app.post("/views", async (req, res) => {
  const result = await ViewSchema.safeParse(req.body);

  if (result.success) {
    const { source, url, visitor, createdAt, meta } = result.data;
    const ack = await db.collection("views").insertOne({ source, url, visitor, createdAt, meta });
    res.status(201).send({ _id: ack.insertedId, source, url, visitor, createdAt, meta });
  } else {
    res.status(400).send(result);
  }
});

app.get("/views", async (req, res) => {
  const result = await db.collection("views").find({}).toArray();
  res.send(result);
});

// Actions
app.post("/actions", async (req, res) => {
  const result = await ActionSchema.safeParse(req.body);

  if (result.success) {
    const { source, url, action, visitor, createdAt, meta } = result.data;
    const ack = await db.collection("actions").insertOne({ source, url, action, visitor, createdAt, meta });
    res.status(201).send({ _id: ack.insertedId, source, url, action, visitor, createdAt, meta });
  } else {
    res.status(400).send(result);
  }
});

app.get("/actions", async (req, res) => {
  const result = await db.collection("actions").find({}).toArray();
  res.send(result);
});

// Goals
app.post("/goals", async (req, res) => {
  const result = await GoalSchema.safeParse(req.body);

  if (result.success) {
    const { source, url, goal, visitor, createdAt, meta } = result.data;
    const ack = await db.collection("goals").insertOne({ source, url, goal, visitor, createdAt, meta });
    res.status(201).send({ _id: ack.insertedId, source, url, goal, visitor, createdAt, meta });
  } else {
    res.status(400).send(result);
  }
});

app.get("/goals", async (req, res) => {
  const result = await db.collection("goals").find({}).toArray();
  res.send(result);
});

// New: GET goal details with associated views and actions for the same visitor
app.get('/goals/:goalId/details', async (req, res) => {
  const { goalId } = req.params;

  if (!ObjectId.isValid(goalId)) {
    return res.status(400).send({ message: 'Invalid goal id' });
  }

  const agg = await db.collection('goals').aggregate([
    { $match: { _id: new ObjectId(goalId) } },
    { $limit: 1 },
    {
      $lookup: {
        from: 'views',
        let: { visitor: '$visitor' },
        pipeline: [
          { $match: { $expr: { $eq: ['$visitor', '$$visitor'] } } },
          { $sort: { createdAt: -1 } }
        ],
        as: 'views'
      }
    },
    {
      $lookup: {
        from: 'actions',
        let: { visitor: '$visitor' },
        pipeline: [
          { $match: { $expr: { $eq: ['$visitor', '$$visitor'] } } },
          { $sort: { createdAt: -1 } }
        ],
        as: 'actions'
      }
    }
  ]).toArray();

  if (!agg || agg.length === 0) {
    return res.status(404).send({ message: 'Goal not found' });
  }

  res.send(agg[0]);
});

// Init mongodb client connection
client.connect().then(() => {
  db = client.db("analyticsDB");
  app.listen(port, () => {
    console.log(`Listening on http://localhost:${port}`);
  });
});

module.exports = app;
