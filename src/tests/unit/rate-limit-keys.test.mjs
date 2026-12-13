import { test } from "node:test";
import assert from "node:assert/strict";

import { generateRateLimitKeyWithSecret } from "../../lib/rate-limiting/key-core.mjs";


// Define reusable cryptographic test configuration

const validConfig = Object.freeze({
    operation: "auth:resend",
    identifierType: "email",
    identifier: "customer@example.com",
    secret: "ab".repeat(32)
});

test("generates a correctly formatted rate-limiting key", () => {

    const key = generateRateLimitKeyWithSecret(validConfig);

    assert.equal(typeof key, "string");

    assert.match(
        key,
        /^auth:resend:email:v1:[a-f0-9]{64}$/
    );

    assert.equal(key.length, 85);

});

// Test 2: Cryptographic determinism

test("generates identical keys for identical inputs", () => {

    const firstKey = generateRateLimitKeyWithSecret(validConfig);

    const secondKey = generateRateLimitKeyWithSecret(validConfig);

    const thirdKey = generateRateLimitKeyWithSecret(validConfig);

    assert.equal(firstKey, secondKey);

    assert.equal(secondKey, thirdKey);

});

// Test 3: Cryptographic operation separation

test("generates different HMAC digests for different operations", () => {

    const resendKey = generateRateLimitKeyWithSecret(validConfig);

    const loginKey = generateRateLimitKeyWithSecret({
        ...validConfig,
        operation: "auth:login"
    });

    const registerKey = generateRateLimitKeyWithSecret({
        ...validConfig,
        operation: "auth:register"
    });

    const resendDigest = resendKey.split(":").at(-1);

    const loginDigest = loginKey.split(":").at(-1);

    const registerDigest = registerKey.split(":").at(-1);

    assert.notEqual(resendDigest, loginDigest);

    assert.notEqual(resendDigest, registerDigest);

    assert.notEqual(loginDigest, registerDigest);

});

test("generates different HMAC digests for different identifiers", () => {

    const firstKey = generateRateLimitKeyWithSecret(validConfig);

    const secondKey = generateRateLimitKeyWithSecret({
        ...validConfig,
        identifier: "customer2@example.com"
    });

    const thirdKey = generateRateLimitKeyWithSecret({
        ...validConfig,
        identifier: "customer3@example.com"
    });

    const firstDigest = firstKey.split(":").at(-1);

    const secondDigest = secondKey.split(":").at(-1);

    const thirdDigest = thirdKey.split(":").at(-1);

    assert.notEqual(firstDigest, secondDigest);

    assert.notEqual(firstDigest, thirdDigest);

    assert.notEqual(secondDigest, thirdDigest);

});

// Test 5: Cryptographic identifier type separation

test("generates different HMAC digests for different identifier types", () => {

    const emailKey = generateRateLimitKeyWithSecret({
        ...validConfig,
        identifierType: "email"
    });

    const ipKey = generateRateLimitKeyWithSecret({
        ...validConfig,
        identifierType: "ip"
    });

    const emailDigest = emailKey.split(":").at(-1);

    const ipDigest = ipKey.split(":").at(-1);

    assert.notEqual(emailDigest, ipDigest);

});

// Test 6: Cryptographic secret separation

test("generates different HMAC digests for different secrets", () => {

    const firstKey = generateRateLimitKeyWithSecret(validConfig);

    const secondKey = generateRateLimitKeyWithSecret({
        ...validConfig,
        secret: "cd".repeat(32)
    });

    const firstDigest = firstKey.split(":").at(-1);

    const secondDigest = secondKey.split(":").at(-1);

    assert.notEqual(firstDigest, secondDigest);

});

// Test 7: Cryptographic privacy protection

test("does not expose raw identifiers or cryptographic secrets", () => {

    const emailConfig = validConfig;

    const ipConfig = {
        ...validConfig,
        identifierType: "ip",
        identifier: "192.0.2.10"
    };

    const emailKey = generateRateLimitKeyWithSecret(emailConfig);

    const ipKey = generateRateLimitKeyWithSecret(ipConfig);

    assert.equal(emailKey.includes(emailConfig.identifier), false);

    assert.equal(emailKey.includes(emailConfig.secret), false);

    assert.equal(ipKey.includes(ipConfig.identifier), false);

    assert.equal(ipKey.includes(ipConfig.secret), false);

});

// Test 8: Cryptographic known-answer verification

test("matches an independently calculated HMAC-SHA256 digest", () => {

    const expectedDigest =
        "fcda0680517c3864dd68676f8912a475c460992da42eda3733b4fd234323bd85";

    const expectedKey =
        `auth:resend:email:v1:${expectedDigest}`;

    const actualKey =
        generateRateLimitKeyWithSecret(validConfig);

    const actualDigest = actualKey.split(":").at(-1);

    assert.equal(actualDigest, expectedDigest);

    assert.equal(actualKey, expectedKey);

});

// Test 9: Defensive operation validation

const invalidOperationCases = [
    {
        description: "empty operation",
        operation: ""
    },
    {
        description: "whitespace-only operation",
        operation: "   "
    },
    {
        description: "numeric operation",
        operation: 123
    },
    {
        description: "null operation",
        operation: null
    },
    {
        description: "undefined operation",
        operation: undefined
    },
    {
        description: "uppercase operation",
        operation: "AUTH:RESEND"
    },
    {
        description: "operation containing spaces",
        operation: "auth:resend verification"
    },
    {
        description: "operation containing empty segments",
        operation: "auth::resend"
    },
    {
        description: "operation beginning with a number",
        operation: "1auth:resend"
    },
    {
        description: "operation containing unsupported characters",
        operation: "auth:resend!"
    },
    {
        description: "operation exceeding maximum length",
        operation: "a".repeat(101)
    }
];

for (const testCase of invalidOperationCases) {

    test(`rejects ${testCase.description}`, () => {

        assert.throws(
            () => generateRateLimitKeyWithSecret({
                ...validConfig,
                operation: testCase.operation
            }),
            {
                message: "INVALID_RATE_LIMIT_OPERATION"
            }
        );

    });

}


// Test 10: Defensive identifier type validation

const invalidIdentifierTypeCases = [
    {
        description: "empty identifier type",
        identifierType: ""
    },
    {
        description: "whitespace-only identifier type",
        identifierType: "   "
    },
    {
        description: "numeric identifier type",
        identifierType: 123
    },
    {
        description: "null identifier type",
        identifierType: null
    },
    {
        description: "undefined identifier type",
        identifierType: undefined
    },
    {
        description: "uppercase identifier type",
        identifierType: "EMAIL"
    },
    {
        description: "unsupported phone identifier type",
        identifierType: "phone"
    },
    {
        description: "unsupported user identifier type",
        identifierType: "user"
    },
    {
        description: "identifier type containing whitespace",
        identifierType: " email "
    },
    {
        description: "array identifier type",
        identifierType: ["email"]
    },
    {
        description: "object identifier type",
        identifierType: { type: "email" }
    }
];

for (const testCase of invalidIdentifierTypeCases) {

    test(`rejects ${testCase.description}`, () => {

        assert.throws(
            () => generateRateLimitKeyWithSecret({
                ...validConfig,
                identifierType: testCase.identifierType
            }),
            {
                message: "INVALID_RATE_LIMIT_IDENTIFIER_TYPE"
            }
        );

    });

};

// Test 11: Defensive identifier validation

const invalidIdentifierCases = [
    {
        description: "empty identifier",
        identifier: ""
    },
    {
        description: "whitespace-only identifier",
        identifier: "   "
    },
    {
        description: "numeric identifier",
        identifier: 123
    },
    {
        description: "null identifier",
        identifier: null
    },
    {
        description: "undefined identifier",
        identifier: undefined
    },
    {
        description: "boolean identifier",
        identifier: true
    },
    {
        description: "array identifier",
        identifier: ["customer@example.com"]
    },
    {
        description: "object identifier",
        identifier: { email: "customer@example.com" }
    },
    {
        description: "identifier containing only tabs",
        identifier: "\t\t"
    },
    {
        description: "identifier containing only newlines",
        identifier: "\n\n"
    },
    {
        description: "identifier exceeding maximum length",
        identifier: "a".repeat(321)
    }
];

for (const testCase of invalidIdentifierCases) {

    test(`rejects ${testCase.description}`, () => {

        assert.throws(
            () => generateRateLimitKeyWithSecret({
                ...validConfig,
                identifier: testCase.identifier
            }),
            {
                message: "INVALID_RATE_LIMIT_IDENTIFIER"
            }
        );

    });

}

// Test 12: Defensive cryptographic secret validation

const invalidSecretCases = [
    {
        description: "empty cryptographic secret",
        secret: ""
    },
    {
        description: "whitespace-only cryptographic secret",
        secret: " ".repeat(64)
    },
    {
        description: "numeric cryptographic secret",
        secret: 123
    },
    {
        description: "null cryptographic secret",
        secret: null
    },
    {
        description: "undefined cryptographic secret",
        secret: undefined
    },
    {
        description: "boolean cryptographic secret",
        secret: true
    },
    {
        description: "array cryptographic secret",
        secret: ["ab".repeat(32)]
    },
    {
        description: "object cryptographic secret",
        secret: { value: "ab".repeat(32) }
    },
    {
        description: "cryptographic secret below required length",
        secret: "a".repeat(63)
    },
    {
        description: "cryptographic secret above required length",
        secret: "a".repeat(65)
    },
    {
        description: "non-hexadecimal cryptographic secret",
        secret: "g".repeat(64)
    },
    {
        description: "cryptographic secret containing whitespace",
        secret: "a".repeat(63) + " "
    },
    {
        description: "cryptographic secret containing a newline",
        secret: "a".repeat(63) + "\n"
    }
];

for (const testCase of invalidSecretCases) {

    test(`rejects ${testCase.description}`, () => {

        assert.throws(
            () => generateRateLimitKeyWithSecret({
                ...validConfig,
                secret: testCase.secret
            }),
            {
                message: "INVALID_RATE_LIMIT_SECRET"
            }
        );

    });

}