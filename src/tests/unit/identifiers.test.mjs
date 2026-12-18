import { test } from "node:test";
import assert from "node:assert/strict";
import { ZodError } from "zod";

import {
    normalizeEmailIdentifier,
    normalizeIpv4Identifier,
    normalizeIpv6Identifier,
    normalizeIpIdentifier
} from "../../lib/rate-limiting/identifiers.mjs";

import {
    generateRateLimitKeyWithSecret
} from "../../lib/rate-limiting/key-core.mjs";

// Test 1 - Email normalization

const emailNormalizationTestCases = [
    {
        name: "canonical email address",
        input: "customer@example.com",
        expected: "customer@example.com"
    },
    {
        name: "mixed-case email address",
        input: "Customer@Example.COM",
        expected: "customer@example.com"
    },
    {
        name: "uppercase email address",
        input: "CUSTOMER@EXAMPLE.COM",
        expected: "customer@example.com"
    },
    {
        name: "email address with surrounding whitespace",
        input: "  customer@example.com  ",
        expected: "customer@example.com"
    },
    {
        name: "mixed-case email with surrounding whitespace",
        input: "  Customer@Example.COM  ",
        expected: "customer@example.com"
    },
    {
        name: "email address containing a plus alias",
        input: "Customer+Solar@Example.COM",
        expected: "customer+solar@example.com"
    },
    {
        name: "email address containing dots",
        input: "First.Last@Example.COM",
        expected: "first.last@example.com"
    }
];

for (const testCase of emailNormalizationTestCases) {

    test(`normalizes ${testCase.name}`, () => {

        const normalized = normalizeEmailIdentifier(
            testCase.input
        );

        assert.equal(normalized, testCase.expected);

    });

}

// Test 2 - Defensive email validation

const invalidEmailTestCases = [
    {
        name: "undefined email",
        input: undefined
    },
    {
        name: "null email",
        input: null
    },
    {
        name: "numeric email",
        input: 12345
    },
    {
        name: "boolean email",
        input: true
    },
    {
        name: "array email",
        input: ["customer@example.com"]
    },
    {
        name: "object email",
        input: {
            email: "customer@example.com"
        }
    },
    {
        name: "empty email",
        input: ""
    },
    {
        name: "whitespace-only email",
        input: "   "
    },
    {
        name: "email without an at symbol",
        input: "customerexample.com"
    },
    {
        name: "email without a local part",
        input: "@example.com"
    },
    {
        name: "email without a domain",
        input: "customer@"
    },
    {
        name: "email containing internal whitespace",
        input: "first last@example.com"
    },
    {
        name: "email exceeding maximum length",
        input: `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(60)}.com`
    }
];

for (const testCase of invalidEmailTestCases) {

    test(`rejects ${testCase.name}`, () => {

        assert.throws(
            () => normalizeEmailIdentifier(
                testCase.input
            ),
            ZodError
        );

    });

}

// Test 3 - IPv4 normalization

const ipv4NormalizationTestCases = [
    {
        name: "canonical IPv4 address",
        input: "192.0.2.10",
        expected: "192.0.2.10"
    },
    {
        name: "IPv4 loopback address",
        input: "127.0.0.1",
        expected: "127.0.0.1"
    },
    {
        name: "private IPv4 address",
        input: "10.0.0.1",
        expected: "10.0.0.1"
    },
    {
        name: "IPv4 address with surrounding whitespace",
        input: "  192.168.1.100  ",
        expected: "192.168.1.100"
    },
    {
        name: "IPv4 address with tabs and newlines",
        input: "\t192.0.2.10\n",
        expected: "192.0.2.10"
    },
    {
        name: "minimum IPv4 address",
        input: "0.0.0.0",
        expected: "0.0.0.0"
    },
    {
        name: "maximum IPv4 address",
        input: "255.255.255.255",
        expected: "255.255.255.255"
    }
];

for (const testCase of ipv4NormalizationTestCases) {

    test(`normalizes ${testCase.name}`, () => {

        const normalized = normalizeIpv4Identifier(
            testCase.input
        );

        assert.equal(normalized, testCase.expected);

    });

}

// Test 4 - Defensive IPv4 validation

const invalidIpv4TestCases = [
    {
        name: "undefined IPv4 identifier",
        input: undefined,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "null IPv4 identifier",
        input: null,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "numeric IPv4 identifier",
        input: 12345,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "boolean IPv4 identifier",
        input: true,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "array IPv4 identifier",
        input: ["192.0.2.10"],
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "object IPv4 identifier",
        input: { ip: "192.0.2.10" },
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "empty IPv4 identifier",
        input: "",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "whitespace-only IPv4 identifier",
        input: "   ",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv4 octet exceeding maximum value",
        input: "256.0.0.1",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv4 address containing negative octet",
        input: "192.0.-1.10",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv4 address containing insufficient octets",
        input: "192.0.2",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv4 address containing excessive octets",
        input: "192.0.2.10.5",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv4 address containing leading zeros",
        input: "192.000.2.10",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv4 address containing a port",
        input: "192.0.2.10:8080",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "comma-separated IPv4 addresses",
        input: "192.0.2.10, 198.51.100.75",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "hostname instead of IPv4 address",
        input: "localhost",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv6 address supplied to IPv4 normalizer",
        input: "2001:db8::1",
        expected: "INVALID_IPV4_IDENTIFIER"
    },
    {
        name: "IPv4-mapped IPv6 address",
        input: "::ffff:192.0.2.10",
        expected: "INVALID_IPV4_IDENTIFIER"
    }
];

for (const testCase of invalidIpv4TestCases) {

    test(`rejects ${testCase.name}`, () => {

        assert.throws(
            () => normalizeIpv4Identifier(
                testCase.input
            ),
            {
                message: testCase.expected
            }
        );

    });

}

// Test 5 - IPv6 canonicalization

const ipv6NormalizationTestCases = [
    {
        name: "canonical IPv6 address",
        input: "2001:db8::1",
        expected: "2001:db8::1"
    },
    {
        name: "fully expanded IPv6 address",
        input: "2001:0db8:0000:0000:0000:0000:0000:0001",
        expected: "2001:db8::1"
    },
    {
        name: "uppercase IPv6 address",
        input: "2001:DB8::1",
        expected: "2001:db8::1"
    },
    {
        name: "IPv6 address with surrounding whitespace",
        input: "   2001:db8::1   ",
        expected: "2001:db8::1"
    },
    {
        name: "IPv6 address with tabs and newlines",
        input: "\t2001:DB8::1\n",
        expected: "2001:db8::1"
    },
    {
        name: "expanded IPv6 loopback address",
        input: "0:0:0:0:0:0:0:1",
        expected: "::1"
    },
    {
        name: "canonical IPv6 loopback address",
        input: "::1",
        expected: "::1"
    },
    {
        name: "expanded unspecified IPv6 address",
        input: "0:0:0:0:0:0:0:0",
        expected: "::"
    },
    {
        name: "canonical unspecified IPv6 address",
        input: "::",
        expected: "::"
    },
    {
        name: "maximum IPv6 address",
        input: "FFFF:FFFF:FFFF:FFFF:FFFF:FFFF:FFFF:FFFF",
        expected: "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"
    },
    {
        name: "IPv6 address with competing zero sequences",
        input: "2001:0:0:1:0:0:0:1",
        expected: "2001:0:0:1::1"
    },
    {
        name: "IPv6 address with equal zero sequences",
        input: "2001:0:0:1:0:0:2:1",
        expected: "2001::1:0:0:2:1"
    }
];

for (const testCase of ipv6NormalizationTestCases) {

    test(`normalizes ${testCase.name}`, () => {

        const normalized = normalizeIpv6Identifier(
            testCase.input
        );

        assert.equal(normalized, testCase.expected);

    });

}

// Test 6 - Defensive IPv6 validation

const invalidIpv6TestCases = [
    {
        name: "undefined IPv6 identifier",
        input: undefined,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "null IPv6 identifier",
        input: null,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "numeric IPv6 identifier",
        input: 12345,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "boolean IPv6 identifier",
        input: true,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "array IPv6 identifier",
        input: ["2001:db8::1"],
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "object IPv6 identifier",
        input: { ip: "2001:db8::1" },
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "empty IPv6 identifier",
        input: "",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "whitespace-only IPv6 identifier",
        input: "   ",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing invalid hexadecimal digits",
        input: "2001:db8::xyz",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 group exceeding four hexadecimal digits",
        input: "2001:12345::1",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing insufficient groups",
        input: "2001:db8:0:0:0:0:1",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing excessive groups",
        input: "2001:db8:0:0:0:0:0:0:1",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing multiple compression sequences",
        input: "2001::db8::1",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing triple colons",
        input: "2001:db8:::1",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing a scope identifier",
        input: "fe80::1%en0",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing a numeric scope identifier",
        input: "fe80::1%3",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "bracketed IPv6 address",
        input: "[2001:db8::1]",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "bracketed IPv6 address containing a port",
        input: "[2001:db8::1]:8080",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "comma-separated IPv6 addresses",
        input: "2001:db8::1, 2001:db8::2",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "hostname instead of IPv6 address",
        input: "localhost",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv4 address supplied to IPv6 normalizer",
        input: "192.0.2.10",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing internal whitespace",
        input: "2001: db8::1",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv4-mapped IPv6 address with invalid octet",
        input: "::ffff:256.0.0.1",
        expected: "INVALID_IPV6_IDENTIFIER"
    }
];

for (const testCase of invalidIpv6TestCases) {

    test(`rejects ${testCase.name}`, () => {

        assert.throws(
            () => normalizeIpv6Identifier(
                testCase.input
            ),
            {
                message: testCase.expected
            }
        );

    });

}

// Test 7 - Unified IP normalization

const unifiedIpTestCases = [
    {
        name: "canonical IPv4 address through unified normalizer",
        input: "192.0.2.10",
        expected: "192.0.2.10"
    },
    {
        name: "IPv4 address with surrounding whitespace",
        input: "  192.0.2.10  ",
        expected: "192.0.2.10"
    },
    {
        name: "canonical IPv6 address through unified normalizer",
        input: "2001:db8::1",
        expected: "2001:db8::1"
    },
    {
        name: "expanded IPv6 address through unified normalizer",
        input: "2001:0db8:0000:0000:0000:0000:0000:0001",
        expected: "2001:db8::1"
    },
    {
        name: "uppercase IPv6 address through unified normalizer",
        input: "2001:DB8::1",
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
        name: "uppercase IPv4-mapped IPv6 address",
        input: "::FFFF:C000:020A",
        expected: "192.0.2.10"
    },
    {
        name: "expanded IPv4-mapped IPv6 address",
        input: "0:0:0:0:0:ffff:c000:020a",
        expected: "192.0.2.10"
    },
    {
        name: "IPv4-mapped IPv6 with surrounding whitespace",
        input: "  ::ffff:192.0.2.10  ",
        expected: "192.0.2.10"
    },
    {
        name: "IPv4-mapped loopback address",
        input: "::ffff:127.0.0.1",
        expected: "127.0.0.1"
    },
    {
        name: "minimum IPv4-mapped address",
        input: "::ffff:0.0.0.0",
        expected: "0.0.0.0"
    },
    {
        name: "maximum IPv4-mapped address",
        input: "::ffff:255.255.255.255",
        expected: "255.255.255.255"
    },
    {
        name: "native IPv6 loopback address",
        input: "::1",
        expected: "::1"
    },
    {
        name: "native IPv6 unspecified address",
        input: "::",
        expected: "::"
    },
    {
        name: "non-mapped IPv6 address containing embedded IPv4",
        input: "64:ff9b::192.0.2.10",
        expected: "64:ff9b::c000:20a"
    }
];

for (const testCase of unifiedIpTestCases) {

    test(`normalizes ${testCase.name}`, () => {

        const normalized = normalizeIpIdentifier(
            testCase.input
        );

        assert.equal(normalized, testCase.expected);

    });

}

// Test 8 - Defensive unified IP validation

const invalidUnifiedIpTestCases = [
    {
        name: "undefined unified IP identifier",
        input: undefined,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "null unified IP identifier",
        input: null,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "numeric unified IP identifier",
        input: 12345,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "boolean unified IP identifier",
        input: true,
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "array unified IP identifier",
        input: ["192.0.2.10"],
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "object unified IP identifier",
        input: { ip: "192.0.2.10" },
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "empty unified IP identifier",
        input: "",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "whitespace-only unified IP identifier",
        input: "   ",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "malformed IPv4 through unified normalizer",
        input: "999.999.999.999",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "IPv4 containing leading zeros",
        input: "192.000.002.010",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "malformed IPv6 through unified normalizer",
        input: "2001:db8::xyz",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "IPv4 address containing a port",
        input: "192.0.2.10:8080",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "bracketed IPv6 address",
        input: "[2001:db8::1]",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "bracketed IPv6 address containing a port",
        input: "[2001:db8::1]:8080",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "comma-separated IP addresses",
        input: "192.0.2.10, 198.51.100.75",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "hostname through unified normalizer",
        input: "localhost",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "malformed IPv4-mapped IPv6 address",
        input: "::ffff:999.0.2.10",
        expected: "INVALID_IP_IDENTIFIER"
    },
    {
        name: "IPv6 address containing a scope identifier",
        input: "fe80::1%en0",
        expected: "INVALID_IPV6_IDENTIFIER"
    },
    {
        name: "IPv6 address containing a numeric scope identifier",
        input: "fe80::1%3",
        expected: "INVALID_IPV6_IDENTIFIER"
    }
];

for (const testCase of invalidUnifiedIpTestCases) {

    test(`rejects ${testCase.name}`, () => {

        assert.throws(
            () => normalizeIpIdentifier(
                testCase.input
            ),
            {
                message: testCase.expected
            }
        );

    });

}

// Test 9 - Cryptographic identity equivalence

const identityKeyTestConfig = Object.freeze({
    operation: "auth:resend",
    secret: "ab".repeat(32)
});

function generateNormalizedIdentityKey(
    identifierType,
    identifier
) {

    const normalized = identifierType === "email"
        ? normalizeEmailIdentifier(identifier)
        : normalizeIpIdentifier(identifier);

    return generateRateLimitKeyWithSecret({
        ...identityKeyTestConfig,
        identifierType,
        identifier: normalized
    });

}

test("equivalent email identities generate identical keys", () => {

    const identifiers = [
        "customer@example.com",
        "Customer@Example.COM",
        "CUSTOMER@EXAMPLE.COM",
        "  customer@example.com  ",
        "\tCustomer@Example.COM\n"
    ];

    const keys = identifiers.map((identifier) =>
        generateNormalizedIdentityKey(
            "email",
            identifier
        )
    );

    assert.equal(new Set(keys).size, 1);

});

test("equivalent IPv4 identities generate identical keys", () => {

    const identifiers = [
        "192.0.2.10",
        "::ffff:192.0.2.10",
        "::ffff:c000:20a",
        "::FFFF:C000:020A",
        "0:0:0:0:0:ffff:c000:020a",
        "  ::ffff:192.0.2.10  "
    ];

    const keys = identifiers.map((identifier) =>
        generateNormalizedIdentityKey(
            "ip",
            identifier
        )
    );

    assert.equal(new Set(keys).size, 1);

});

test("equivalent native IPv6 identities generate identical keys", () => {

    const identifiers = [
        "2001:db8::1",
        "2001:0db8:0000:0000:0000:0000:0000:0001",
        "2001:DB8::1",
        "2001:0DB8:0:0:0:0:0:1",
        "  2001:db8::1  "
    ];

    const keys = identifiers.map((identifier) =>
        generateNormalizedIdentityKey(
            "ip",
            identifier
        )
    );

    assert.equal(new Set(keys).size, 1);

});

test("distinct email identities generate distinct keys", () => {

    const identifiers = [
        "customer@example.com",
        "customer2@example.com",
        "customer+solar@example.com",
        "first.last@example.com",
        "firstlast@example.com"
    ];

    const keys = identifiers.map((identifier) =>
        generateNormalizedIdentityKey(
            "email",
            identifier
        )
    );

    assert.equal(
        new Set(keys).size,
        identifiers.length
    );

});

test("distinct IP identities generate distinct keys", () => {

    const identifiers = [
        "192.0.2.10",
        "192.0.2.11",
        "198.51.100.75",
        "2001:db8::1",
        "2001:db8::2",
        "64:ff9b::192.0.2.10"
    ];

    const keys = identifiers.map((identifier) =>
        generateNormalizedIdentityKey(
            "ip",
            identifier
        )
    );

    assert.equal(
        new Set(keys).size,
        identifiers.length
    );

});