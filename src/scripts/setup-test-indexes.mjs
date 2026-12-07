import { MongoClient } from "mongodb";
import dotenv from "dotenv"

// 1. Load environment variables
dotenv.config({ path: ".env.local" })

// 2. Retrieve database configuration
const uri = process.env.MONGODB_URI
const databaseName = process.env.MONGODB_DB

// 3. Validate database configuration
if (!uri) {
    throw new Error("MONGODB_URI_MISSING");
}

if (!databaseName) {
    throw new Error("MONGODB_DB_MISSING");
}

// 4. Prevent execution against unintended databases
if (databaseName !== "community_solar_os_dev" ) {
    throw new Error("UNSAFE_TEST_DATABASE")
}

// 5. Initialize MongoDB client
const client = new MongoClient(uri);

// 6. Establish database connection
try {
    await client.connect();

    const db = client.db(databaseName);

    const rateLimitsTest = db.collection("rateLimitsTest");

// 7. Create rate-limiting test index
await rateLimitsTest.createIndex(
    { key: 1 },
    {
        unique: true,
        name: "rate_limits_test_key_unique"
    }
);


console.log("Rate limiting test index created");


} finally {
    await client.close();

}
