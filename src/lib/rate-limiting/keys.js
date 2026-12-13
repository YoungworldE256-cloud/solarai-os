import "server-only";

import { generateRateLimitKeyWithSecret } from "./key-core.mjs";


export function generateRateLimitKey({
    operation,
    identifierType,
    identifier
}) {

    // Retrieve the server-side cryptographic secret

    const secret = process.env.RATE_LIMIT_HMAC_SECRET;

    // Reject missing cryptographic configuration

    if (!secret) {
        throw new Error("RATE_LIMIT_HMAC_SECRET_MISSING");
    }

    // Delegate protected key generation to the cryptographic core

    return generateRateLimitKeyWithSecret({
        operation,
        identifierType,
        identifier,
        secret
    });


}