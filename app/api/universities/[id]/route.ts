import { apiError, json } from "@/lib/api";
import { universityById } from "@/lib/university-catalog";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return json({ success: true, university: await universityById(id) });
  } catch (error) { return apiError(error); }
}
