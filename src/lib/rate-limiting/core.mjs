




export async function consumeRateLimitWithCollection(
    collection,
    {
        key,
        limit,
        windowMs
    }
) {

    // 1. Validate rate-limiting configuration

    if (typeof key !== "string" || key.trim().length === 0 ) {
        throw new Error("INVALID_RATE_LIMIT_KEY") 
    }

    if (!Number.isSafeInteger(limit) || limit <= 0 ) {
        throw new Error("INVALID_RATE_LIMIT_LIMIT")
    }

    if (!Number.isSafeInteger(windowMs) || windowMs <= 0 ) {
        throw new Error("INVALID_RATE_LIMIT_WINDOW")
    }

    // 2. Validate maximum window duration

    const maxWindowMs = 30 * 24 * 60 * 60 * 1000;

    if (windowMs > maxWindowMs) {
        throw new Error("INVALID_RATE_LIMIT_WINDOW")
    }
    

    // 3. Atomically consume request allowance

    const pipeline = [

        // Stage 1. Determine whether the window has expired
        {
            $set: {
                windowExpired: {
                    $lte: [
                        {
                            $ifNull: [
                                "$expiresAt",
                                new Date(0)
                            ]
                        },
                        "$$NOW"
                    ]
                }
            }
        },

        // Stage 2. Determine whether the request is allowed
        {
            $set: {
                requestAllowed: {
                    $or: [
                        "$windowExpired",
                        {
                            $lt: [
                                {
                                    $ifNull: [
                                        "$count",
                                        0
                                    ]
                                },
                                limit
                            ]
                        }
                    ]
                }
            }
        },

        // Stage 3. Conditionally reset or increment the counter
        {
            $set: {
                count: {
                    $cond: [
                        "$windowExpired",
                        1,
                        {
                            $cond: [
                                "$requestAllowed",
                                {
                                    $add: [
                                        {
                                            $ifNull: [
                                                "$count",
                                                0
                                            ]
                                        },
                                        1
                                    ]
                                },
                                "$count"
                            ]
                        }
                    ]
                }
            }
        },

        // Stage 4. Conditionally update window timestamps
        {
            $set: {
                windowStart: {
                    $cond: [
                        "$windowExpired",
                        "$$NOW",
                        "$windowStart"
                    ]
                },

                expiresAt: {
                    $cond: [
                        "$windowExpired",
                        {
                            $add: [
                                "$$NOW",
                                windowMs
                            ]
                        },
                        "$expiresAt"
                    ]
                }
            }
        },

        // 4. Remove temporary calculation fields
        {
            $unset: "windowExpired"
        }
 
    ]

    // 4. Execute the atomic rate-limiting operation
    let result;

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++ ) {

        try {

            result = await collection.findOneAndUpdate(
                { key },
                pipeline,
                {
                    upsert: true,
                    returnDocument: "after",
                    includeResultMetadata: false
                }
            );

            break;

        } catch (error) {

            const isDuplicateKey = 
                error.code === 11000 &&
                error.keyPattern?.key === 1;


            if (!isDuplicateKey || attempt === maxAttempts ) {
                throw error;
            }
        }
    }
    

    // 5. Return rate-limiting decision

    if (!result) {
        throw new Error("RATE_LIMIT_RESULT_MISSING");
    
    }

        const allowed = result.requestAllowed;

        const remaining = Math.max(
            0,
            limit - result.count
        )

        const retryAfterSeconds = allowed
            ? 0
            : Math.max(
                1,
                Math.ceil(
                    (result.expiresAt.getTime() - Date.now()) / 1000
                )
            );

        return {
            allowed,
            remaining,
            retryAfterSeconds
        }
     
}