import { z } from "zod";

export const vehicleInputSchema = z.object({
  name: z.string().trim().min(2, "Informe um nome.").max(60),
  make: z.string().trim().min(2, "Informe a marca.").max(40),
  model: z.string().trim().min(1, "Informe o modelo.").max(50),
  year: z.number().int().min(1950).max(new Date().getFullYear() + 1),
  plate: z.string().trim().max(12).optional().transform((value) => value || null),
});

export const serviceRecordInputSchema = z.object({
  title: z.string().trim().min(2, "Descreva o serviço.").max(100),
  category: z.enum(["Revisão", "Óleo", "Pneus", "Reparo", "Documentação", "Outro"]),
  serviceDate: z.iso.date(),
  odometerKm: z.number().int().min(0).max(2_000_000),
  amount: z.number().positive().max(100_000_000),
  notes: z.string().trim().max(500).optional().default(""),
});
