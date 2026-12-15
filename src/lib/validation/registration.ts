import { z } from "zod";
import { ALL_COUNTRIES, PINNED_COUNTRIES, PR_MUNICIPALITIES, US_STATES } from "@/lib/data/locations";
import { findBlockedNameTerm, isAllowedRegistrationEmail } from "@/lib/validation/content-filter";

const strictEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value), {
    message: "Escribe un correo electrónico válido.",
  })
  .refine((value) => isAllowedRegistrationEmail(value), {
    message: "Escribe un correo electrónico válido y personal.",
  });

export const registrationSchema = z
  .object({
    roomCode: z.string().trim().min(4).max(12),
    name: z.string().trim().min(2).max(80),
    country: z.string().trim().min(2).max(100),
    university: z.string().trim().min(2).max(120),
    age: z.number().int().min(0).max(150),
    email: strictEmailSchema,
    acceptedTerms: z.boolean().optional().default(false),
    newsletterOptIn: z.boolean(),
  })
  .transform((data) => ({
    roomCode: data.roomCode,
    name: data.name.replace(/\s+/g, " ").trim(),
    country: data.country,
    university: data.university.trim(),
    age: data.age,
    email: data.email,
    acceptedTerms: data.acceptedTerms,
    newsletterOptIn: data.newsletterOptIn,
  }))
  .refine((data) => [...PINNED_COUNTRIES, ...ALL_COUNTRIES].some(country => country === data.country), {
    message: "Selecciona un país válido.",
    path: ["country"],
  })
  .refine((data) => data.country === "Puerto Rico" ? PR_MUNICIPALITIES.some(region => region === data.university) : data.country === "United States" ? US_STATES.some(region => region === data.university) : data.university === data.country, {
    message: "Selecciona un municipio o estado válido.",
    path: ["university"],
  })
  .refine((data) => data.name.split(" ").filter((part) => part.trim().length > 0).length >= 2, {
    message: "Escribe tu nombre y tu apellido.",
    path: ["name"],
  })
  .refine((data) => /^[\p{L}\p{M}\s.'’\-]+$/u.test(data.name) && data.name.split(" ").every(part => /\p{L}/u.test(part)), {
    message: "El nombre y apellido deben contener letras.",
    path: ["name"],
  })
  .refine((data) => !findBlockedNameTerm(data.name), {
    message: "Revisa el nombre y apellido ingresados.",
    path: ["name"],
  });

export type RegistrationInput = z.infer<typeof registrationSchema>;
