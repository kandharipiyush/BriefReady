import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  full_name: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.string().optional(),
  company: z.string().optional(),
});

export const newAnalysisSchema = z.object({
  title: z.string().min(3, "Project title must be at least 3 characters").max(255),
  client_name: z.string().max(160).optional(),
  project_type: z.string().min(2),
  source_channel: z.string().min(2),
  original_request: z
    .string()
    .min(20, "Paste at least 20 characters from the client request so BriefReady can extract requirements.")
    .max(30000),
  ai_consent_given: z.boolean().default(false),
});

export const createRequirementSchema = z.object({
  title: z.string().min(2, "Title is required"),
  description: z.string().min(4, "Description is required"),
  category: z.string().min(2),
  priority: z.enum(["Critical", "High", "Medium", "Low"]),
  status: z.enum(["CONFIRMED", "UNCLEAR", "MISSING", "AI_SUGGESTION"]),
  weight: z.number().min(0.5).max(10),
  is_critical_blocker: z.boolean().default(false),
  evidence_quote: z.string().optional(),
});
