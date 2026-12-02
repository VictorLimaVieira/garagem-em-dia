import express, { type NextFunction, type Request, type Response } from "express";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { database } from "./database.js";
import { serviceRecordInputSchema, vehicleInputSchema } from "./validation.js";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const serverDirectory = dirname(fileURLToPath(import.meta.url));
const frontendDirectory = resolve(serverDirectory, "../../client/dist");

interface VehicleRow {
  id: number; name: string; make: string; model: string; year: number;
  plate: string | null; created_at: string;
}
interface ServiceRecordRow {
  id: number; vehicle_id: number; title: string; category: string;
  service_date: string; odometer_km: number; amount_cents: number;
  notes: string; created_at: string;
}

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function getVehicle(id: number): VehicleRow | undefined {
  return database.prepare("SELECT * FROM vehicles WHERE id = ?").get(id) as VehicleRow | undefined;
}

function formatRecord(row: ServiceRecordRow) {
  return {
    id: row.id, vehicleId: row.vehicle_id, title: row.title, category: row.category,
    serviceDate: row.service_date, odometerKm: row.odometer_km,
    amount: row.amount_cents / 100, notes: row.notes,
  };
}

function validationMessage(issues: Array<{ path: PropertyKey[]; message: string }>) {
  return {
    error: "Confira os campos e tente novamente.",
    fields: issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
  };
}

app.use(express.json({ limit: "50kb" }));

app.get("/api/health", (_request, response) => response.json({ status: "ok" }));

app.get("/api/vehicles", (_request, response) => {
  const vehicles = database.prepare("SELECT * FROM vehicles ORDER BY created_at DESC, id DESC").all() as VehicleRow[];
  response.json(vehicles);
});

app.post("/api/vehicles", (request, response) => {
  const result = vehicleInputSchema.safeParse(request.body);
  if (!result.success) return response.status(400).json(validationMessage(result.error.issues));

  const vehicle = result.data;
  const insert = database.prepare(
    "INSERT INTO vehicles (name, make, model, year, plate) VALUES (?, ?, ?, ?, ?)",
  ).run(vehicle.name, vehicle.make, vehicle.model, vehicle.year, vehicle.plate);
  return response.status(201).json(getVehicle(Number(insert.lastInsertRowid)));
});

app.get("/api/vehicles/:vehicleId/records", (request, response) => {
  const vehicleId = parseId(request.params.vehicleId);
  if (vehicleId === null) return response.status(400).json({ error: "Identificador inválido." });
  if (!getVehicle(vehicleId)) return response.status(404).json({ error: "Veículo não encontrado." });

  const rows = database.prepare(
    "SELECT * FROM service_records WHERE vehicle_id = ? ORDER BY service_date DESC, id DESC",
  ).all(vehicleId) as ServiceRecordRow[];
  return response.json(rows.map(formatRecord));
});

app.get("/api/vehicles/:vehicleId/summary", (request, response) => {
  const vehicleId = parseId(request.params.vehicleId);
  if (vehicleId === null) return response.status(400).json({ error: "Identificador inválido." });
  if (!getVehicle(vehicleId)) return response.status(404).json({ error: "Veículo não encontrado." });

  const summary = database.prepare(
    "SELECT COUNT(*) AS recordCount, COALESCE(SUM(amount_cents), 0) AS totalCents, MAX(service_date) AS latestService FROM service_records WHERE vehicle_id = ?",
  ).get(vehicleId) as { recordCount: number; totalCents: number; latestService: string | null };

  return response.json({
    recordCount: summary.recordCount,
    total: summary.totalCents / 100,
    latestService: summary.latestService,
  });
});

app.post("/api/vehicles/:vehicleId/records", (request, response) => {
  const vehicleId = parseId(request.params.vehicleId);
  if (vehicleId === null) return response.status(400).json({ error: "Identificador inválido." });
  if (!getVehicle(vehicleId)) return response.status(404).json({ error: "Veículo não encontrado." });

  const result = serviceRecordInputSchema.safeParse(request.body);
  if (!result.success) return response.status(400).json(validationMessage(result.error.issues));

  const record = result.data;
  const insert = database.prepare(
    "INSERT INTO service_records (vehicle_id, title, category, service_date, odometer_km, amount_cents, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(
    vehicleId, record.title, record.category, record.serviceDate,
    record.odometerKm, Math.round(record.amount * 100), record.notes,
  );
  const created = database.prepare("SELECT * FROM service_records WHERE id = ?")
    .get(Number(insert.lastInsertRowid)) as ServiceRecordRow;
  return response.status(201).json(formatRecord(created));
});

app.delete("/api/records/:recordId", (request, response) => {
  const recordId = parseId(request.params.recordId);
  if (recordId === null) return response.status(400).json({ error: "Identificador inválido." });
  const result = database.prepare("DELETE FROM service_records WHERE id = ?").run(recordId);
  if (result.changes === 0) return response.status(404).json({ error: "Registro não encontrado." });
  return response.status(204).end();
});

app.use("/api", (_request, response) => response.status(404).json({ error: "Rota não encontrada."}));

if (existsSync(frontendDirectory)) {
  app.use(express.static(frontendDirectory));
  app.use((request, response, next) => {
    if (request.method !== "GET") return next();
    return response.sendFile(resolve(frontendDirectory, "index.html"));
  });
}

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  console.error(error);
  response.status(500).json({ error: "Ocorreu um erro interno." });
});

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT precisa ser um número entre 1 e 65535.");
}
app.listen(port, () => console.log("API disponível em http://localhost:" + port));
