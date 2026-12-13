import { createHmac } from "node:crypto";


export function generateRateLimitKeyWithSecret({
    operation,
    identifierType,
    identifier,
    secret
}) {

    if (
        typeof operation !== "string" ||
        operation.length > 100 ||
        !/^[a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*)*$/.test(operation)
    ) {
        throw new Error("INVALID_RATE_LIMIT_OPERATION")
    }

    // Validate supported identifier types

    const supportedIdentifierTypes = ["email", "ip"];

    if (!supportedIdentifierTypes.includes(identifierType)) {
        throw new Error("INVALID_RATE_LIMIT_IDENTIFIER_TYPE")
    }

    // Validate identifier 

    if (
        typeof identifier !== "string"  ||
        identifier.length > 320 ||
        identifier.trim().length === 0

    ) {
        throw new Error("INVALID_RATE_LIMIT_IDENTIFIER")
    }

    // Validate cryptographic secret

    if (
        typeof secret !== "string" ||
        secret.length !== 64 || 
        !/^[a-f0-9]{64}$/i.test(secret)

    ) {
        throw new Error("INVALID_RATE_LIMIT_SECRET")
    }

    // Convert hexidecimal secret into binary buffer

    const secretBuffer = Buffer.from(secret, "hex");

    // Define the cryptographic key version

    const version = "v1";

    // Construct the domain-seperated message

    const message = JSON.stringify([
        version,
        operation,
        identifierType,
        identifier
    ]);

    // Generation HMAC-SHA256 digest

    const digest = createHmac("sha256", secretBuffer)
         .update(message)
         .digest("hex");

    // COnstuct and return the protected rate-limiting key

    return `${operation}:${identifierType}:${version}:${digest}`
    

}