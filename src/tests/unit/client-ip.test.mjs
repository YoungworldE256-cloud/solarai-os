import { test } from "node:test";
import assert from "node:assert/strict";

import {
    getTrustedClientIpWithConfig
} from "../../lib/rate-limiting/client-ip-core.mjs";


const developmentConfig = Object.freeze({
    environment: "development"
});

const productionConfig = Object.freeze({
    environment: "production",
    proxyMode: "trusted-single-header",
    trustedHeader: "x-real-ip"
});

// Construct isolated request objects for individual test

function createRequest(headers = {}) {
    return {
        headers: new Headers(headers)
    };

}

// test 1 - Development fallback policy

test("returns the fixed development IP when no headers are supplied", () => {

    const request = createRequest();

    const clientIp = getTrustedClientIpWithConfig(
        request,
        developmentConfig
    );

    assert.equal(clientIp, "127.0.0.1")

})

// Test 2 - Development forwarding header resistance

test("ignores forwarding headers in development", () => {

    const request = createRequest({
        "x-forwarded-for": "203.0.113.50",
        "x-real-ip": "198.51.100.75"
    });

    const clientIp = getTrustedClientIpWithConfig(
        request,
        developmentConfig
    );

    assert.equal(clientIp, "127.0.0.1");

    assert.notEqual(clientIp, "203.0.113.50");

    assert.notEqual(clientIp, "198.51.100.75");

});

// Test 3 - Production trusted header extraction

test("extracts the configured trusted IP header in production", () => {

    const request = createRequest({
        "x-real-ip": "192.0.2.10"
    });

    const clientIp = getTrustedClientIpWithConfig(
        request,
        productionConfig
    );

    assert.equal(clientIp, "192.0.2.10");

});

// Test 4 - Production header selection and isolation

test("ignores non-configured forwarding headers in production", () => {

    const request = createRequest({
        "x-real-ip": "192.0.2.10",
        "x-forwarded-for": "203.0.113.50",
        "cf-connecting-ip": "198.51.100.75"
    });

    const clientIp = getTrustedClientIpWithConfig(
        request,
        productionConfig
    );

    assert.equal(clientIp, "192.0.2.10");

    assert.notEqual(clientIp, "203.0.113.50");

    assert.notEqual(clientIp, "198.51.100.75");

});

// Test 5 - Production IP normalization

const normalizationTestCases = [
    {
        name: "expanded IPv6 address",
        input: "2001:0DB8:0000:0000:0000:0000:0000:0001",
        expected: "2001:db8::1"
    },
    {
        name: "uppercase IPv6 address",
        input: "2001:0DB8::1",
        expected: "2001:db8::1"
    },
    {
        name: "canonical IPv6 address",
        input: "2001:db8::1",
        expected: "2001:db8::1"
    },
    {
        name: "IPv4-mapped IPv6 dotted notation",
        input: "::ffff:192.0.2.10",
        expected: "192.0.2.10"
    },
    {
        name: "IPv4-mapped IPv6 hexadecimal notation",
        input: "::ffff:c000:20a",
        expected: "192.0.2.10"
    },
    {
        name: "canonical IPv4 address",
        input: "192.0.2.10",
        expected: "192.0.2.10"
    }
];

for (const testCase of normalizationTestCases) {

    test(`normalizes ${testCase.name} in production`, () => {

        const request = createRequest({
            "x-real-ip": testCase.input
        });

        const clientIp = getTrustedClientIpWithConfig(
            request,
            productionConfig
        );

        assert.equal(clientIp, testCase.expected);

    });

};

// Test 6 - Defensive request validation

const invalidRequestTestCases = [
    {
        name: "undefined request",
        request: undefined
    },
    {
        name: "null request",
        request: null
    },
    {
        name: "empty request object",
        request: {}
    },
    {
        name: "null headers",
        request: { headers: null }
    },
    {
        name: "missing header getter",
        request: { headers: {} }
    },
    {
        name: "non-function header getter",
        request: {
            headers: {
                get: "invalid"
            }
        }
    },
    {
        name: "numeric request",
        request: 12345
    },
    {
        name: "string request",
        request: "invalid-request"
    }
];

for (const testCase of invalidRequestTestCases) {

    test(`rejects ${testCase.name}`, () => {

        assert.throws(
            () => getTrustedClientIpWithConfig(
                testCase.request,
                developmentConfig
            ),
            {
                message: "INVALID_CLIENT_IP_REQUEST"
            }
        );

    });

}

// Test 7 - Defensive configuration validation

const invalidConfigTestCases = [
    {
        name: "undefined configuration",
        config: undefined,
        expected: "INVALID_CLIENT_IP_CONFIG"
    },
    {
        name: "null configuration",
        config: null,
        expected: "INVALID_CLIENT_IP_CONFIG"
    },
    {
        name: "array configuration",
        config: [],
        expected: "INVALID_CLIENT_IP_CONFIG"
    },
    {
        name: "string configuration",
        config: "production",
        expected: "INVALID_CLIENT_IP_CONFIG"
    },
    {
        name: "numeric configuration",
        config: 12345,
        expected: "INVALID_CLIENT_IP_CONFIG"
    },
    {
        name: "missing environment",
        config: {},
        expected: "UNSUPPORTED_CLIENT_IP_ENVIRONMENT"
    },
    {
        name: "unsupported environment",
        config: {
            environment: "staging"
        },
        expected: "UNSUPPORTED_CLIENT_IP_ENVIRONMENT"
    },
    {
        name: "missing production proxy mode",
        config: {
            environment: "production"
        },
        expected: "INVALID_TRUSTED_PROXY_MODE"
    },
    {
        name: "unsupported production proxy mode",
        config: {
            ...productionConfig,
            proxyMode: "untrusted"
        },
        expected: "INVALID_TRUSTED_PROXY_MODE"
    },
    {
        name: "missing trusted header configuration",
        config: {
            ...productionConfig,
            trustedHeader: undefined
        },
        expected: "INVALID_TRUSTED_CLIENT_IP_HEADER"
    },
    {
        name: "invalid trusted header configuration",
        config: {
            ...productionConfig,
            trustedHeader: "invalid header"
        },
        expected: "INVALID_TRUSTED_CLIENT_IP_HEADER"
    }
];

for (const testCase of invalidConfigTestCases) {

    test(`rejects ${testCase.name}`, () => {

        const request = createRequest({
            "x-real-ip": "192.0.2.10"
        });

        assert.throws(
            () => getTrustedClientIpWithConfig(
                request,
                testCase.config
            ),
            {
                message: testCase.expected
            }
        );

    });

}

// Test 8 - Missing, ambiguous and malformed trusted headers

const invalidHeaderTestCases = [
    {
        name: "missing trusted header",
        headers: {},
        expected: "TRUSTED_CLIENT_IP_UNAVAILABLE"
    },
    {
        name: "empty trusted header",
        headers: {
            "x-real-ip": ""
        },
        expected: "TRUSTED_CLIENT_IP_UNAVAILABLE"
    },
    {
        name: "whitespace-only trusted header",
        headers: {
            "x-real-ip": "   "
        },
        expected: "TRUSTED_CLIENT_IP_UNAVAILABLE"
    },
    {
        name: "multiple trusted IP addresses",
        headers: {
            "x-real-ip": "192.0.2.10, 198.51.100.75"
        },
        expected: "TRUSTED_CLIENT_IP_UNAVAILABLE"
    },
    {
        name: "missing trusted header with competing headers",
        headers: {
            "x-forwarded-for": "203.0.113.50",
            "cf-connecting-ip": "198.51.100.75"
        },
        expected: "TRUSTED_CLIENT_IP_UNAVAILABLE"
    },
    {
        name: "malformed trusted IP address",
        headers: {
            "x-real-ip": "invalid-ip-address"
        },
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "invalid IPv4 address",
        headers: {
            "x-real-ip": "999.999.999.999"
        },
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "invalid IPv6 address",
        headers: {
            "x-real-ip": "2001:db8::xyz"
        },
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "trusted IP address containing a port",
        headers: {
            "x-real-ip": "192.0.2.10:8080"
        },
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "malformed trusted header with valid competing header",
        headers: {
            "x-real-ip": "invalid-ip-address",
            "x-forwarded-for": "203.0.113.50"
        },
        expected: "INVALID_IP_IDENTIFIER"
    }
];

for (const testCase of invalidHeaderTestCases) {

    test(`rejects ${testCase.name}`, () => {

        const request = createRequest(testCase.headers);

        assert.throws(
            () => getTrustedClientIpWithConfig(
                request,
                productionConfig
            ),
            {
                message: testCase.expected
            }
        );

    });

}