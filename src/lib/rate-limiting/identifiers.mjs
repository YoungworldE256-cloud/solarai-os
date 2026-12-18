import { isIP } from "node:net"
import { URL } from "node:url";
import { emailSchema } from "../validations/email.mjs";

// Normalize and validate an email rate-limiting identifier

export function normalizeEmailIdentifier(identifier) {

    return emailSchema.parse(identifier);

}


// Normalize and validfate an IPv4 rate-limiting identifier

export function normalizeIpv4Identifier(identifier) {

    if (typeof identifier !== "string") {
        throw new Error("INVALID_IP_IDENTIFIER")

    }

    const normalized = identifier.trim();

    if (isIP(normalized) !== 4) {
        throw new Error("INVALID_IPV4_IDENTIFIER")
    }

    return normalized;

}

// Normalize and validate an IPv6 rate-limiting identifier

export function normalizeIpv6Identifier(identifier) {

    if (typeof identifier !== "string") {
        throw new Error("INVALID_IP_IDENTIFIER");
    }

    const normalized = identifier.trim();

    if (normalized.includes("%") || isIP(normalized) !== 6) {
        throw new Error("INVALID_IPV6_IDENTIFIER");
    }

    const url = new URL(`http://[${normalized}]/`);

    return url.hostname.slice(1, -1);

}

// Normalixe IPv4, IPv6 and IPv4 maooed IPv6 identifiers

export function normalizeIpIdentifier(identifier) {

    if (typeof identifier !== "string") {
        throw new Error("INVALID_IP_IDENTIFIER")
    }

    const normalized = identifier.trim();

    const version = isIP(normalized);

    if (version === 4) {
        return normalizeIpv4Identifier(normalized)
    };

    if (version === 6) {

        const canonical = normalizeIpv6Identifier(normalized);

        if (canonical.startsWith("::ffff:")) {

            const parts = canonical.slice(7).split(":");

            const high = parseInt(parts[0], 16);
            const low = parseInt(parts[1], 16);

            return [
                (high >> 8) & 255,
                high & 255,
                (low >> 8) & 255,
                low & 255
            ].join(".")

        }

        return canonical;

    }

    throw new Error("INVALID_IP_IDENTIFIER")

}