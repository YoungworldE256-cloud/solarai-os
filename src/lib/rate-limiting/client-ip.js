import "server-only";
import { getTrustedClientIpWithConfig } from "./client-ip-core.mjs";

// Supply server-side trust configuration to the client IP core

export function getTrustedClientIp(request) {

    const config = {
        environment: process.env.NODE_ENV,
        proxyMode: process.env.TRUSTED_PROXY_MODE,
        trustedHeader: process.env.TRUSTED_CLIENT_IP_HEADER
    };

    return getTrustedClientIpWithConfig(request, config);


}