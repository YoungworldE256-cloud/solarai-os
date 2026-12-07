import { NextResponse } from "next/server";

import { ZodError } from "zod";

import { resendVerificationEmail } from "@/lib/services/auth";

import { sendVerificationEmail } from "@/lib/services/email";


export async function POST(request) {

    try {

        // 1. Parse the incoming request body
        const body = await request.json();

        // 2. Execute the resend verification buisness operatiion
        const result = await resendVerificationEmail(body);

        // 3. Send a verification email if the account is eligible
        if (result) {

            try {

                await sendVerificationEmail({
                    email: result.user.email,
                    name: result.user.name,
                    token: result.verificationToken
                });

            } catch (emailError) {

                console.error("RESEND_VERIFICATION_EMAIL_FAILED")
            }
        }

        // 4. Returning a generic response
        return NextResponse.json(
            {
                success: true,
                message: "If your account is eligible, a verification email will be sent."
            },
            {
                status: 200
            }
        )

    } catch (error) {

        // 5. Handle invalid request data
        if (error instanceof ZodError) {

            return NextResponse.json(
                {
                    success: false,
                    message: "Please provide a valid email address"
                },
                {
                    status: 400
                }
            )
        };

        // 6. Handle malformed data
        if (error instanceof SyntaxError) {

            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid request body"
                },
                {
                    status: 400
                }
            );
        }

          // 7. Handle unexpected server errors
    console.error("RESEND_VERIFICATION_REQUEST_FAILED")

    return NextResponse.json(
        {
            success: false,
            message: "Something went worng. Please try again later."
        },
        {
            status: 500
        }
    );

   }

  
}