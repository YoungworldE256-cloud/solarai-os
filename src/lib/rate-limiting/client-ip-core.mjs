import { normalizeIpIdentifier } from "./identifiers.mjs";

// Extract and normalize a client IP using explicit trust configuration

export function getTrustedClientIpWithConfig(
    request,
    config
) {

   if (
        !request ||
        typeof request.headers?.get !== "function"
    ) {
        throw new Error("INVALID_CLIENT_IP_REQUEST");
    }

    if (
        !config ||
        typeof config !== "object" ||
        Array.isArray(config)
    ) {
        throw new Error("INVALID_CLIENT_IP_CONFIG");
    }

    const {
        environment,
        proxyMode,
        trustedHeader
    } = config;

    // Development-only fallback identity

    if (environment === "development") {
        return normalizeIpIdentifier("127.0.0.1");
    }

    // Reject unsupported execution environments

    if (environment !== "production") {
        throw new Error("UNSUPPORTED_CLIENT_IP_ENVIRONMENT");
    }

    // Validate the supported proxy mode

    if (proxyMode !== "trusted-single-header") {
        throw new Error("INVALID_TRUSTED_PROXY_MODE");
    }

    // Validate the configured header name

    if (
        typeof trustedHeader !== "string" ||
        !/^[a-z0-9-]+$/.test(trustedHeader)
    ) {
        throw new Error("INVALID_TRUSTED_CLIENT_IP_HEADER");
    }

    // Extract the configured client IP header

    const clientIp = request.headers.get(trustedHeader);

    // Reject missing or ambiguous IP values

    if (
        typeof clientIp !== "string" ||
        clientIp.trim().length === 0 ||
        clientIp.includes(",")
    ) {
        throw new Error("TRUSTED_CLIENT_IP_UNAVAILABLE");
    }

    // Delegate IP validation and normalization

    return normalizeIpIdentifier(clientIp);

}
