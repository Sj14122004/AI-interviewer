import z from "zod";

export const preInterviewBody = z.object({
    linkedin: z.string().optional(),//TODO add linkedin
    github: z.string()
})