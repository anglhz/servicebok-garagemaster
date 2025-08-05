import { z } from "zod";

// Authentication validation schemas
export const authSchema = {
  signIn: z.object({
    email: z
      .string()
      .min(1, "Email är obligatorisk")
      .email("Ange en giltig email-adress")
      .max(255, "Email får inte vara längre än 255 tecken")
      .toLowerCase()
      .transform((email) => email.trim()),
    password: z
      .string()
      .min(1, "Lösenord är obligatoriskt")
      .max(255, "Lösenord får inte vara längre än 255 tecken"),
  }),
  
  signUp: z.object({
    email: z
      .string()
      .min(1, "Email är obligatorisk")
      .email("Ange en giltig email-adress")
      .max(255, "Email får inte vara längre än 255 tecken")
      .toLowerCase()
      .transform((email) => email.trim()),
    password: z
      .string()
      .min(8, "Lösenord måste vara minst 8 tecken")
      .max(128, "Lösenord får inte vara längre än 128 tecken")
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
        "Lösenord måste innehålla minst en stor bokstav, en liten bokstav, en siffra och ett specialtecken"),
  }),
};

// Profile validation schema
export const profileSchema = z.object({
  first_name: z
    .string()
    .max(50, "Förnamn får inte vara längre än 50 tecken")
    .regex(/^[a-zA-ZåäöÅÄÖ\s-']*$/, "Förnamn får bara innehålla bokstäver, mellanslag, bindestreck och apostrofer")
    .transform((name) => name.trim())
    .optional(),
  last_name: z
    .string()
    .max(50, "Efternamn får inte vara längre än 50 tecken")
    .regex(/^[a-zA-ZåäöÅÄÖ\s-']*$/, "Efternamn får bara innehålla bokstäver, mellanslag, bindestreck och apostrofer")
    .transform((name) => name.trim())
    .optional(),
  email: z
    .string()
    .email("Ange en giltig email-adress")
    .max(255, "Email får inte vara längre än 255 tecken")
    .toLowerCase()
    .transform((email) => email.trim()),
});

// Contact/Support validation schema
export const contactSchema = z.object({
  subject: z
    .string()
    .min(1, "Ämne är obligatoriskt")
    .max(100, "Ämne får inte vara längre än 100 tecken")
    .transform((subject) => subject.trim()),
  message: z
    .string()
    .min(10, "Meddelandet måste vara minst 10 tecken")
    .max(2000, "Meddelandet får inte vara längre än 2000 tecken")
    .transform((message) => message.trim()),
});

// Password change validation schema
export const passwordChangeSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Nuvarande lösenord är obligatoriskt"),
  newPassword: z
    .string()
    .min(8, "Nytt lösenord måste vara minst 8 tecken")
    .max(128, "Nytt lösenord får inte vara längre än 128 tecken")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      "Nytt lösenord måste innehålla minst en stor bokstav, en liten bokstav, en siffra och ett specialtecken"),
  confirmPassword: z
    .string()
    .min(1, "Bekräfta nytt lösenord"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Lösenorden stämmer inte överens",
  path: ["confirmPassword"],
});

// File upload validation
export const fileUploadSchema = z.object({
  file: z
    .instanceof(File)
    .refine((file) => file.size <= 10 * 1024 * 1024, "Filen får inte vara större än 10MB")
    .refine((file) => {
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'text/plain',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ];
      return allowedTypes.includes(file.type);
    }, "Filtypen stöds inte. Tillåtna format: JPEG, PNG, WebP, PDF, TXT, DOC, DOCX"),
});

// Input sanitization function
export function sanitizeInput(input: string): string {
  return input
    .trim()
    .replace(/[<>\"']/g, '') // Remove potentially dangerous characters
    .replace(/\s+/g, ' '); // Normalize whitespace
}

// Validation error formatter
export function formatValidationErrors(errors: z.ZodError): string {
  return errors.issues.map(error => error.message).join('. ');
}