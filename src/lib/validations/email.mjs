import { z } from "zod";

// Shared email validation and normalization policy

export const emailSchema = z.string()
    .trim()
    .toLowerCase()
    .max(254, "Email address is to long")
    .pipe(z.email("Enter a valid email address"));