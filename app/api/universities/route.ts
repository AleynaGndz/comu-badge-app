import { apiError, json } from "@/lib/api";
import { listUniversities } from "@/lib/university-catalog";

export async function GET() {
  try { return json({ success: true, universities: await listUniversities() }); }
  catch (error) { return apiError(error); }
}
