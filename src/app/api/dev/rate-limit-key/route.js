import { NextResponse } from "next/server";

import { generateRateLimitKey } from "@/lib/rate-limiting/keys";

export async function POST() {

    // Restrict this testing endpoint to development

    if (process.env.NODE_ENV !== "development") {
        return NextResponse.json(
            {
                message: "Not Found"
            },
            {
                status: 404
            }
        );
    }

    try {

        // Construct an artificial runtime configuration

        const testConfig = {
            operation: "auth:resend",
            identifierType: "email",
            identifier: "customer@example.com"
        };

        // Generate protected keys through the server-only wrapper

        const firstKey = generateRateLimitKey(testConfig);

        const secondKey = generateRateLimitKey(testConfig);

        // Verify the protected key format

        const validFormat = 
            typeof firstKey === "string" &&
            /^auth:resend:email:v1:[a-f0-9]{64}$/.test(firstKey); 

        // Verify cryptographic determinism

        const deterministic = firstKey === secondKey;

        // Verify that the raw identifier is not exposed

        const identifierProtected = 
            typeof firstKey === "string" &&
            !firstKey.includes(testConfig.identifier);

        const allPassed =
            validFormat &&
            deterministic &&
            identifierProtected;

        // Return safe runtime verification results

        return NextResponse.json(
            {
                success: allPassed,
                checks: {
                    validFormat,
                    deterministic,
                    identifierProtected
                }
            },
            {
                status: allPassed ? 200 : 500
            }
        );


    } catch (error) {
 
        console.error("RATE_LIMIT_KEY_TEST_FAILED");

        return NextResponse.json(
            {
                success: false,
                message: "Rate limit key test failed"
            },
            {
                status: 500
            }
        );

    }


}