import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

// Every request body is checked here before a route uses it. Fields arrive
// as plain strings and numbers only, so nobody can slip a database filter
// such as { "not": "" } into a lookup.

const email = z.string().trim().toLowerCase().max(254).email("Enter a valid email address.");
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters for the password.")
  .max(128, "Use at most 128 characters for the password.");
const interviewId = z.string().uuid("That interview doesn't exist.");
const linkToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "This link isn't valid. Ask for a new one.");

const GITHUB_USER = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

// Accepts "octocat", "github.com/octocat" or "https://github.com/octocat/".
export function githubUsername(input: string) {
  const name = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?github\.com\//i, "")
    .replace(/\/+$/, "");
  return GITHUB_USER.test(name) ? name : null;
}

export const schemas = {
  register: z.object({
    name: z.string().trim().min(1, "Enter your name.").max(80),
    email,
    password: newPassword,
  }),
  login: z.object({
    email,
    password: z.string().min(1, "Enter your password.").max(128),
    googleCredential: z.string().max(4096).optional(),
  }),
  google: z.object({ credential: z.string().min(1).max(4096) }),
  emailOnly: z.object({ email }),
  resetPassword: z.object({ token: linkToken, password: newPassword }),
  token: z.object({ token: linkToken }),
  preInterview: z.object({
    github: z
      .string()
      .max(200)
      .transform((value, ctx) => {
        const name = githubUsername(value);
        if (!name) {
          ctx.addIssue({ code: "custom", message: "Enter a GitHub profile link or username." });
          return z.NEVER;
        }
        return name;
      }),
  }),
  interview: z.object({ interviewId }),
  stop: z.object({
    interviewId,
    duration: z.coerce.number().int().min(0).max(24 * 60 * 60).optional(),
  }),
  transcribe: z.object({
    interviewId,
    line: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
  }),
  clientError: z.object({
    detail: z.string().trim().min(1).max(1000),
    page: z.string().max(200).regex(/^\/[^\s]*$/, "Page must be a path."),
  }),
  speak: z.object({ text: z.string().trim().min(1, "Text is required").max(5000) }),
};

// Replaces req.body with the checked copy, or answers 400 with the first
// problem in words a person can act on.
export function body(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const issue = result.error.issues[0];
      // Type errors only come from scripts, not from the website's forms.
      const message =
        issue && issue.code !== "invalid_type" ? issue.message : "Some details are missing or wrong.";
      return res.status(400).json({ success: false, message });
    }
    req.body = result.data;
    next();
  };
}

export const MEDIA_NAME = /^[a-z0-9-]{1,40}$/;
