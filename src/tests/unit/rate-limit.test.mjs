import { test, mock } from "node:test";

import assert from "node:assert/strict";

import{
    consumeRateLimitWithCollection
} from "../../lib/rate-limiting/core.mjs";



// Baseline valid configuration

const validConfig = {
    key: "test:rate-limit:validation",
    limit: 6,
    windowMs: 60 * 1000

};

const invalidConfigurations = [
    {
        name:"Rejects an empty rate limit key",
        overrides: {
            key: ""
        },
        expectedError: "INVALID_RATE_LIMIT_KEY"
    },
    {
        name: "Rejects a whitespace-only rate limit key",
        overrides: {
            key: " "
        },
        expectedError: "INVALID_RATE_LIMIT_KEY"
    },
    {
        name: "Rejects a numeric rate limit key",
        overrides: {
            key: 123
        },
        expectedError: "INVALID_RATE_LIMIT_KEY"
    },
    {
        name: "Rejects a null rate limit key",
        overrides: {
            key: null
        },
        expectedError: "INVALID_RATE_LIMIT_KEY"
    },
    {
       name: "Rejects an undefined rate limit key",
       overrides: {
        key: undefined
       },
       expectedError: "INVALID_RATE_LIMIT_KEY"
    },

    // Invalid limit configurations
    {
        name: "Rejects a zero rate limit",
        overrides: {
            limit: 0
        },
        expectedError: "INVALID_RATE_LIMIT_LIMIT"
    },
    {
        name: "Rejects a negative rate limit",
        overrides: {
            limit: -1
        },
        expectedError: "INVALID_RATE_LIMIT_LIMIT"
    },
    {
        name: "Rejects a fractional rate limit",
        overrides: {
            limit: 1.5
        },
        expectedError: "INVALID_RATE_LIMIT_LIMIT"
    },
    {
        name: "Rejects a string rate limit",
        overrides: {
            limit: "5"
        },
        expectedError: "INVALID_RATE_LIMIT_LIMIT"
    },
    {
        name: "Rejects an unsafe integer rate limit",
        overrides: {
            limit: Number.MAX_SAFE_INTEGER + 1
        },
        expectedError: "INVALID_RATE_LIMIT_LIMIT"
    },

    // Invalid window configurations

    {
        name: "Rejects a zero rate limit window",
        overrides: {
            windowMs: 0
        },
        expectedError: "INVALID_RATE_LIMIT_WINDOW"
    },
    {
        name: "Rejects a negative rate limit window",
        overrides: {
            windowMs: -1000
        },
        expectedError: "INVALID_RATE_LIMIT_WINDOW"
    },
    {
        name: "Rejects a fractional rate limit window",
        overrides: {
            windowMs: 1.5
       },
        expectedError: "INVALID_RATE_LIMIT_WINDOW"
    },
    {
        name: "Rejects a string rate limit window",
        overrides: {
            windowMs: "60000"
        },
        expectedError: "INVALID_RATE_LIMIT_WINDOW"
    },
    {
        name: "Rejects a rate limit window exceeding 30 days",
        overrides: {
            windowMs: (30 * 24 * 60 * 60 * 1000) + 1
        },
        expectedError: "INVALID_RATE_LIMIT_WINDOW"
    }

    
];

// Parameterized configuration validation tests

for (const testCase of invalidConfigurations) {
    test(testCase.name, async () => {

        // Arrange 

        const mockCollection = {
            findOneAndUpdate: mock.fn()
        };

        const config = {
            ...validConfig,
            ...testCase.overrides
        };

        // Act and Assert

        await assert.rejects(
            async () => {
                await consumeRateLimitWithCollection(
                    mockCollection,
                    config
                );
            },
            {
                message: testCase.expectedError
            }
        );



        // Assert - Verify No Database Operations

        assert.equal(
            mockCollection.findOneAndUpdate.mock.callCount(),

            0
        );


    });
};

// Test 2 - Successful duplicate - key retry recovery

test("Retries a duplicate-key error and successfully recovers", async () => {

    // Arrange 

    const config = {
        key: "test:duplicate-key-recovery",
        limit: 5,
        windowMs: 60 * 1000
    };


    const duplicateKeyError = new Error(
        "E11000 duplicate key error"
    );

    duplicateKeyError.code = 11000;

    duplicateKeyError.keyPattern = {
        key: 1
    };


    // Mock database response

    const mockDatabaseResponse = {
        key: config.key,
        count: 1,
        requestAllowed: true,
        expiresAt: new Date(
            Date.now() + config.windowMs
        )
    };

    // Mock Collection

    let invocationCount = 0;

    const mockCollection = {
        findOneAndUpdate: mock.fn(async () => {
            
            invocationCount++;

            if (invocationCount === 1) {
                
                throw duplicateKeyError;

            }

            return mockDatabaseResponse

        })
    }

    // Act

    const result = await consumeRateLimitWithCollection(
        mockCollection,
        config
    );

    // Assert

    assert.equal(result.allowed, true);

    assert.equal(
        result.remaining,
        config.limit - mockDatabaseResponse.count
    );

    assert.equal(result.retryAfterSeconds, 0);

    // Assert - Verify retry behavior

    assert.equal(
        mockCollection.findOneAndUpdate.mock.callCount(),
        2
    );

    assert.equal(invocationCount, 2);

});


// Test 3 - Duplicate key retry exhaustion

test("Stops retrying after reaching the maximum attempts", async () => {

    // Arrange

    const config = {
        key: "test:retry-exhaustion",
        limit: 5,
        windowMs: 60 * 1000
    };

    const duplicateKeyError = new Error(
        "E11000 duplicate key error"
    );

    duplicateKeyError.code = 11000;

    duplicateKeyError.keyPattern = {
        key: 1
    };

    // Mock Collection 

    const mockCollection = {
        findOneAndUpdate: mock.fn(async () => {

            throw duplicateKeyError

        })
    };

    // Act and Assert

    await assert.rejects(
        async () => {

            await consumeRateLimitWithCollection(
                mockCollection,
                config
            );


        },

        (error) => {

            return error === duplicateKeyError

        }
     )

    // Assert - Verify retry exhaustion

    assert.equal(
        mockCollection.findOneAndUpdate.mock.callCount(),
        3
        
    );

});

// Test 4 - Successfully recovery on the final attempt

test("Successfully recovers on the final permitted attempt", async () => {

    // Arrange 

    const config = {
        key: "test:final-attempt-recovery",
        limit: 5,
        windowMs: 60 * 1000 
    };

    const duplicateKeyError = new Error(
        "E11000 duplicate key error"
    );

    duplicateKeyError.code = 11000;

    duplicateKeyError.keyPattern = {
        key: 1
    }

    // Mock database response

    const mockDatabaseResponse = {
        key: config.key,
        count: 1,
        requestAllowed: true,
        expiresAt: new Date(
            Date.now() + config.windowMs
        )
    };



    // Mock collection

    let invocationCount = 0;

    const mockCollection = {
        findOneAndUpdate: mock.fn(async () => {

            invocationCount++;

            if (invocationCount <= 2) {


                throw duplicateKeyError

            };

            return mockDatabaseResponse

        })
    };


    // Act

    const result = await consumeRateLimitWithCollection(
        mockCollection,
        config
    );


    // Assert - Verify successful recovery

    assert.equal(result.allowed, true);

    assert.equal(
        result.remaining,
        config.limit - mockDatabaseResponse.count
    );

    assert.equal(result.retryAfterSeconds, 0)



    // Assert - Verify final attempt recovery

    assert.equal(
        mockCollection.findOneAndUpdate.mock.callCount(),
        3
    );

    assert.equal(invocationCount, 3);

});

// Test 5 - Unrelated duplicate-key error rejection

test("Does not retry unrelated duplicate-key errors", async () => {

    // Arrange 

    const config = {
        key: "test:unrelated-duplicate-key",
        limit: 5,
        windowMs: 60 * 1000
        };

    const duplicateKeyError = new Error(
         "E11000 unrelated duplicate key error"
        )

        duplicateKeyError.code = 11000;

        duplicateKeyError.keyPattern = {
            otherField: 1
        };

    // Mock Collection

    const mockCollection = {
        findOneAndUpdate: mock.fn(async () => {

          throw duplicateKeyError;


            })
        };

    // Act and Assert

    await assert.rejects(
        async () => {

            await consumeRateLimitWithCollection(
                mockCollection,
                config
            );

        },

        (error) => {

            return error === duplicateKeyError;

        }
    )

    // Assert - verify no retry occurred

    assert.equal(
        mockCollection.findOneAndUpdate.mock.callCount(),
        1
    );

});


// Test 6 - Unexpected database error propagation

test("Immediately propagates non-duplicate-key database errors", async () => {

    // Arrange

    const config = {
        key: "test:unexpected-database-error",
        limit: 5,
        windowMs: 60 * 1000
    };

    const databaseError = new Error(
        "Database shutdown in progress"
    );

    databaseError.code = 91;

    // Mock Collection 

    const mockCollection = {
        findOneAndUpdate: mock.fn(async () => {

            throw databaseError;

        })
    };

    // Act and Assert

    await assert.rejects(
        async () => {

            await consumeRateLimitWithCollection(
                mockCollection,
                config
            );
        },

        (error) => {

            return error === databaseError
        }
    )


    // Assert - Verify no retry occurred

    assert.equal(
        mockCollection.findOneAndUpdate.mock.callCount(),
        1
    );

});


// Test 7 - Duplicate-key errors without keyPattern

test("Safely propagates duplicate-key errors without keyPattern", async () => {

    // Arrange 

    const config = {
        key: "test:missing-key-pattern",
        limit: 5,
        windowMs: 60 * 1000
    };

    const duplicateKeyError = new Error(
        "E11000 duplicate key error without keyPattern"
    );

    duplicateKeyError.code = 11000;


    // Mock Collection

    const mockCollection = {
        findOneAndUpdate: mock.fn(async () => {

            throw duplicateKeyError;

        })
    };

    // Act and Assert

    await assert.rejects(
        async () => {

            await consumeRateLimitWithCollection(
                mockCollection,
                config
            );

        },

        (error) => {

            return error === duplicateKeyError;

        }
    )


    // Assert - Verify no retry occurred

    assert.equal(
        mockCollection.findOneAndUpdate.mock.callCount(),
        1
    );



});


// Test 8 - Missing database result

test("Rejects a missing database result", async () => {

    // Arrange

    const config = {
        key: "test:missing-database-result",
        limit: 5,
        windowMs: 60 * 1000
    };


    // Mock Collection 

    const mockCollection = {
        findOneAndUpdate: mock.fn(async () => {

            return null

        })
    }

    // Act and Assert

    await assert.rejects(
        async () => {

            await consumeRateLimitWithCollection(
                mockCollection,
                config
            )


        },
        {
            name: "Error",
            message: "RATE_LIMIT_RESULT_MISSING"
        }

    )

    // Assert - Verify database invocation count

    assert.equal(
        mockCollection.findOneAndUpdate.mock.callCount(),
        1
    );

})