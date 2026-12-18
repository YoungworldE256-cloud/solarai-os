import { NextResponse } from "next/server";

import { getTrustedClientIp } from "@/lib/rate-limiting/client-ip";


export async function GET(request) {

    if (process.env.NODE_ENV !== "development") {
        return NextResponse.json(
            { message: "Not found" },
            { status: 404 }
        );

    }

    try {

        const clientIp = getTrustedClientIp(request);

        return NextResponse.json(
            {
                success: true,
                clientIp
            }
        );

    } catch (error) {

        console.error("CLIENT_IP_TEST_FAILED");

        return NextResponse.json(
            {
                success: false,
                message: "Cient IP test failed"
            },
            {
                status: 500
            }
        );
    }

}