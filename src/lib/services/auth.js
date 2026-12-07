import "server-only";

import {
  getDatabase,
  getMongoClient
} from "../db/mongodb";

import { registrationSchema,
         resendVerificationSchema
 } from "@/lib/validations/auth";

import { hashPassword } from "@/lib/auth/passwords";

import { createEmailVerificationToken,
         replaceEmailVerificationToken
 } from "@/lib/services/email-verification";




export async function registerUser(input) {
    // 1. Validate and normalize registration data
    const data = registrationSchema.parse(input);

    // 2. Hash the password before storing it
    const passwordHash = await hashPassword(data.password);

    // 3. Connect to MongoDB
    const db = await getDatabase();

    // 4. Select the users collection
    const users = db.collection("users");

    // 5. Prepare the user document
    const now = new Date();

    const user = {
        name: data.name,
        email: data.email,
        phone: data.phone,
        zipCode: data.zipCode,

        passwordHash,

        status: "pending",
        emailVerifiedAt: null,

        createdAt: now,
        updatedAt: now,
    };

    // 6 Get the mongoDB client
    const client = await getMongoClient();
    
    // 7. Start a mongDB session
    const session = client.startSession();

    try {
        const result = await session.withTransaction(async () => {
            // Create the pending user
            const insertResult = await users.insertOne(
                user,
                { session }
            );

            // Generate and store verification token
            const verificationToken = 
               await createEmailVerificationToken(
                insertResult.insertedId,
                { session }
               );

            return {
                user: {
                    id: insertResult.insertedId.toString(),
                    name: user.name,
                    email: user.email,
                    phone: user.phone,
                    zipCode: user.zipCode,
                    status: user.status
                },
                verificationToken
            };
        });

        return result;
    } finally {
        await session.endSession();
    }

}


export async function resendVerificationEmail(input) {
    // 1. Validate and normalize the submitted email
    const data = resendVerificationSchema.parse(input)

    // 2. Connect to MongoDb
    const db = await getDatabase();

    // 3. Select the users collection
    const users = db.collection("users")

    // 4. Get the MongoDB client
    const client = await getMongoClient();

    // 5. Start a MongoDB session
    const session = client.startSession();

    try {
        const result = await session.withTransaction(async () => {

            const now = new Date();

            //.6 Locate and conditionally update an eligible user
            const user = await users.findOneAndUpdate(
                {
                    email: data.email,
                    status: "pending",
                    emailVerifiedAt: null
                },
                {
                    $set: {
                        updatedAt: now
                    },
                    $inc: {
                        verificationRequestVersion: 1
                    }
                },
                {
                    session,
                    returnDocument: "after",
                    projection : {
                        _id: 1,
                        name: 1,
                        email: 1
                    }
                }
            );

            // 7. Stop if no eligible user
            if (!user) {
                return null
            }

            // 8. Replace the user's verification token
            const verificationToken =
                 await replaceEmailVerificationToken(
                    user._id,
                    { session }
                 );

            // 9. Return the information required for email delivery
            return {
                user: {
                    id: user._id.toString(),
                    name: user.name,
                    email: user.email
                },
                verificationToken
            }
        });

        return result;


    } finally {

        await session.endSession();
    }

}