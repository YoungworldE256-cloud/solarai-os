import { NextResponse } from "next/server";

import { consumeRateLimit } from "@/lib/services/rate-limit";


export async function POST() {

    if (process.env.NODE_ENV !== "development" ) {
        return NextResponse.json(
            { message: "Not Found" },
            { status: 404 }
        );

    } 

    try {

        const result = await consumeRateLimit({
            key: "dev:test:rate-limit",
            limit: 5,
            windowMs: 60 * 1000
        });

        return NextResponse.json(result);


    } catch (error) {

        console.error("RATE_LIMIT_TEST_FAILED", error)

        return NextResponse.json(
            {
                success: false,
                message: "Rate limit test failed"
            },
            {
                status: 500
            }
        )
    }

    
}