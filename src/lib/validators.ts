import { z } from "zod";
import { onlyDigits } from "./utils";

export const emailSchema = z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(160);
export const passwordSchema = z
  .string()
  .min(8, "A senha precisa ter ao menos 8 caracteres.")
  .max(128, "Senha muito longa.")
  .regex(/[A-Za-z]/, "Use ao menos uma letra.")
  .regex(/\d/, "Use ao menos um número.");
export const phoneSchema = z
  .string()
  .trim()
  .transform(onlyDigits)
  .refine((v) => v.length >= 10 && v.length <= 13, "Informe um telefone com DDD.");
export const optionalPhone = z
  .string()
  .trim()
  .transform(onlyDigits)
  .refine((v) => v === "" || (v.length >= 10 && v.length <= 13), "Informe um telefone com DDD.")
  .optional();
export const nameSchema = z.string().trim().min(3, "Informe o nome completo.").max(120);
export const optionalText = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .optional()
    .transform((v) => (v ? v : null));
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido.");
export const moneySchema = z
  .string()
  .trim()
  .min(1, "Informe o valor.")
  .regex(/^[\d.,\sR$]+$/, "Valor inválido.");
export const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true" || v === "1");
export const intSchema = (min = 0, max = 100000, msg = "Número inválido.") =>
  z.coerce.number({ message: msg }).int(msg).min(min, msg).max(max, msg);
