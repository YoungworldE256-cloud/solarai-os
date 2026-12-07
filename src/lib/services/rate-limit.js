import "server-only"

import { getDatabase } from "@/lib/db/mongodb";

import {
    consumeRateLimitWithCollection
} from "@/lib/rate-limiting/core.mjs"


// Preserve the existing named export
export { consumeRateLimitWithCollection };


export async function consumeRateLimit(config) {

    const db = await getDatabase();

    const rateLimits =  db.collection("rateLimits");

    return consumeRateLimitWithCollection(
        rateLimits,
        config
    );
}