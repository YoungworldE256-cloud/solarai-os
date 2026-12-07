import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { MongoClient } from "mongodb";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";

import {
    consumeRateLimitWithCollection
} from "../../lib/rate-limiting/core.mjs"



// 1. Load environment configuration 
dotenv.config({ path: ".env.local" })

const uri = process.env.MONGODB_URI;
const databaseName  = process.env.MONGODB_DB;

// 2 Validate environment configuration

if (!uri) {
    throw new Error("MONGODB_URI_MISSING");
}

if (!databaseName) {
    throw new Error("MONGODB_DB_MISSING");
}

if (databaseName !== "community_solar_os_dev") {
    throw new Error("UNSAFE_TEST_DATABASE")
}

// 3 Declare database dependencies
let client;
let collection;

// 4. Establish testing database connection
before (async () => {

    client = new MongoClient(uri);

    await client.connect()

    const db = client.db(databaseName);

    collection = db.collection("rateLimitsTest");


})


test("Reset an existing expired rate limit document", async () => {

    const key = `test:expired-window:${randomUUID()}`;

    const limit = 5;
    const windowMs = 60 * 1000;

    const now = Date.now();

    const expiredDocument = {
        key,
        count: limit,
        requestAllowed: false,
        windowStart: new Date(now -(2 * windowMs)),
        expiresAt: new Date(now - windowMs)
    };

    // Arrange - Insert the document safely
    try {

        const inserted = await collection.insertOne(
            expiredDocument
        )

        // Act - Execute the rate-limiting algorithm
        const result = await consumeRateLimitWithCollection(
            collection,
            {
                key,
                limit,
                windowMs
            }
        );

        // Assert - Verify the expected behavior

        assert.equal(result.allowed, true);

        assert.equal(result.remaining, 4);

        assert.equal(result.retryAfterSeconds, 0);

        // Assert - Verify persisted database state

        const updatedDocument = await collection.findOne({ key });

        assert.ok(updatedDocument);

        assert.equal(
            updatedDocument._id.toString(), 
            inserted.insertedId.toString()
        );

        assert.equal(updatedDocument.count, 1);

        assert.equal(updatedDocument.requestAllowed, true);

        // Assert - Verify the renewed rate limit window

        assert.ok(updatedDocument.windowStart instanceof Date);

        assert.ok(updatedDocument.expiresAt instanceof Date);

        assert.ok(
            updatedDocument.windowStart.getTime() >
            expiredDocument.windowStart.getTime()
        );

        assert.ok(
            updatedDocument.expiresAt.getTime() > 
            expiredDocument.expiresAt.getTime()
        );

        assert.equal(
            updatedDocument.expiresAt.getTime() - 
            updatedDocument.windowStart.getTime(),
            windowMs
        );

        assert.equal(
            Object.hasOwn(updatedDocument, "windowExpired"),
            false
        );

        assert.equal(
            await collection.countDocuments({ key }),
            1
        );


    } finally {

        await collection.deleteOne({ key })

    }
}) 

// Test 2 - Independent key isolation

test("Updates only the document matching the supplied key", async () => {

    // Arrange 
    const keyA = `test:key-isolation:A:${randomUUID()}`

    const keyB = `test:key-isolation:B:${randomUUID()}`

    const limit = 5

    const windowMs = 60 * 1000;

    const now = Date.now();

    const documentA = {
        key: keyA,
        count: limit,
        requestAllowed: false,
        windowStart: new Date(now - (2 * windowMs)),
        expiresAt: new Date(now - windowMs),
    }

    const documentB = {
        key: keyB,
        count: 3,
        requestAllowed: true,
        windowStart: new Date(now),
        expiresAt: new Date(now + windowMs)
    }


    try {

    const inserted = await collection.insertMany([
        documentA,
        documentB
    ]);

    const originalDocumentB = await collection.findOne({
        key: keyB
    });

    assert.ok(originalDocumentB);

    // Act - Execute algorithm against KeyA

    const result = await consumeRateLimitWithCollection(
        collection,
        {
            key: keyA,
            limit,
            windowMs
        }
    );


    // Assert - Verify targeted document

    assert.equal(result.allowed, true);

    assert.equal(result.remaining, limit - 1);

    assert.equal(result.retryAfterSeconds, 0);

    const updatedDocumentA = await collection.findOne({
        key: keyA
    });

    assert.ok(updatedDocumentA);

    assert.equal(
        updatedDocumentA._id.toString(),
        inserted.insertedIds[0].toString()
    );

    assert.equal(updatedDocumentA.count, 1);

    assert.equal(updatedDocumentA.requestAllowed, true)


    // Assert Verify independent document

    const updatedDocumentB = await collection.findOne({
        key: keyB
    });

    assert.ok(updatedDocumentB);

    assert.deepEqual(
        updatedDocumentB,
        originalDocumentB
    );

    assert.equal(
        await collection.countDocuments({ key: keyA }),
        1
    );

    assert.equal(
        await collection.countDocuments({ key: keyB }),
        1
    )


} finally {

    await collection.deleteMany({
        key: {
            $in: [keyA, keyB]
        }
    });
};


})


test("Enforces a rate limit of one request", async () => {

    // Arrange 
    
    const key = `test:single-request:${randomUUID()}`;

    const limit = 1;

    const windowMs = 60 * 1000;

    try {

        // Act

        const firstResult = await consumeRateLimitWithCollection(
            collection,
            {
                key,
                limit,
                windowMs
            }
        );

        const secondResult = await consumeRateLimitWithCollection(
            collection,
            {
                key,
                limit,
                windowMs
            }
        );


        // Assert

        assert.equal(firstResult.allowed, true);

        assert.equal(firstResult.remaining, 0);

        assert.equal(firstResult.retryAfterSeconds, 0);

        // Assert - Verify the second request

        assert.equal(secondResult.allowed, false);

        assert.equal(secondResult.remaining, 0);

        assert.ok(secondResult.retryAfterSeconds > 0);

        assert.ok(
            Number.isInteger(secondResult.retryAfterSeconds)
        );

        assert.ok(
            secondResult.retryAfterSeconds <= windowMs / 1000
        );

        // Verify persisted database state

        const persistedDocument = await collection.findOne({ key });

        assert.ok(persistedDocument);

        assert.equal(persistedDocument.key, key);

        assert.equal(persistedDocument.count, 1);

        assert.equal(persistedDocument.requestAllowed, false)

        // Assert - Verify persisted window configuration

        assert.ok(persistedDocument.windowStart instanceof Date);

        assert.ok(persistedDocument.expiresAt instanceof Date);

        assert.equal(
            persistedDocument.expiresAt.getTime() -
            persistedDocument.windowStart.getTime(),
            windowMs
        );

        // Assert - Verify document integrity

        assert.equal(
            Object.hasOwn(persistedDocument, "windowExpired"),
            false
        );

        assert.equal(
            await collection.countDocuments({ key }),
            1
        )
    



    } finally {

        await collection.deleteOne({ key })
    }

    

});


test("Preserves active window state when a request is denied", async () => {

    // Arrange 

    const key = `test:denied-state:${randomUUID()}`;

    const limit = 5;

    const windowMs = 60 * 1000;

    const now = Date.now();

    const activeDocument = {
        key,
        count: limit,
        requestAllowed: true,
        windowStart: new Date(now - 10000),
        expiresAt: new Date(now - 10000 + windowMs)
    }

    try {

        await collection.insertOne(activeDocument)

        const originalDocument = await collection.findOne({ key });

        assert.ok(originalDocument);


        // Act

        const result = await consumeRateLimitWithCollection(
            collection,
            {
                key,
                limit,
                windowMs
            }
        )



        // Assert

        // Assert - Verify denied request behavior

        assert.equal(result.allowed, false);

        assert.equal(result.remaining, 0);

        assert.ok(result.retryAfterSeconds > 0);

        assert.ok(
            Number.isInteger(result.retryAfterSeconds)
        );

        assert.ok(
            result.retryAfterSeconds <= windowMs / 1000
        );

        // Assert - Retrieve updated database state

        const updatedDocument = await collection.findOne({ key });

        assert.ok(updatedDocument);

        // Assert - Verify document identity preservation

        assert.equal(
            updatedDocument._id.toString(),
            originalDocument._id.toString()
        );

        assert.equal(
            updatedDocument.key,
            originalDocument.key
        );

        // Assert - Verify counter preservation

        assert.equal(
            updatedDocument.count,
            originalDocument.count
        );

        assert.equal(
            updatedDocument.requestAllowed,
            false
        );

        // Assert - Verify timestamp preservation

        assert.ok(
            updatedDocument.windowStart instanceof Date
        );

        assert.ok(
            updatedDocument.expiresAt instanceof Date
        );

        assert.equal(
            updatedDocument.windowStart.getTime(),
            originalDocument.windowStart.getTime()
        );

        assert.equal(
            updatedDocument.expiresAt.getTime(),
            originalDocument.expiresAt.getTime()
        );

        // Assert - Verify document integrity

        assert.equal(
            Object.hasOwn(updatedDocument, "windowExpired"),
            false
        );

        assert.equal(
            await collection.countDocuments({ key }),
            1
        );



    } finally {

        await collection.deleteOne({ key })


    }


});









// 5. Release testing database resources
after (async () => {
    if (client) {
        await client.close();
    }
})