// Read source records through the Supabase Management API.
import type { Database } from "../integrations/supabase/types";

const MANAGEMENT_API = "https://api.supabase.com/v1/projects";
type SourceTable = "memory_records" | "knowledge_items" | "resources";

export type ReadonlyRows = { rows: Array<Record<string, unknown>> } | { error: string };

const columns = {
  memory_records: [
    "id",
    "user_id",
    "project_id",
    "title",
    "content",
    "memory_type",
    "importance",
    "pinned",
    "tags",
    "expires_at",
    "created_at",
    "updated_at",
  ],
  knowledge_items: [
    "id",
    "user_id",
    "project_id",
    "title",
    "content",
    "source_type",
    "source_url",
    "mime_type",
    "status",
    "tags",
    "created_at",
    "updated_at",
  ],
  resources: [
    "id",
    "slug",
    "name",
    "description",
    "resource_type",
    "category_slug",
    "license",
    "verified",
    "published",
    "source",
    "updated_at",
  ],
} as const satisfies {
  [Table in SourceTable]: ReadonlyArray<keyof Database["public"]["Tables"][Table]["Row"]>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function fetchSupabaseReadonlyRows(
  table: SourceTable,
  limit = 1000,
): Promise<ReadonlyRows> {
  if (!Object.hasOwn(columns, table) || !Number.isSafeInteger(limit) || limit < 1 || limit > 1000) {
    return { error: "Invalid read-only query parameters" };
  }

  const url = process.env["SUPABASE_URL"];
  const projectRef = url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/)?.[1];
  if (!projectRef) return { error: "Invalid or missing SUPABASE_URL" };

  const token = process.env["SUPABASE_MANAGEMENT_TOKEN"]?.trim();
  if (!token) return { error: "Missing SUPABASE_MANAGEMENT_TOKEN" };

  const projection = columns[table];
  const query = `SELECT ${projection.join(", ")} FROM public."${table}" ORDER BY updated_at DESC, id DESC LIMIT ${limit}`;

  try {
    const response = await fetch(`${MANAGEMENT_API}/${projectRef}/database/query/read-only`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return { error: `Management API HTTP ${response.status} for ${table}` };

    const payload: unknown = await response.json();
    const rows = isRecord(payload)
      ? (payload["rows"] ?? payload["results"] ?? payload["data"])
      : payload;
    if (
      !Array.isArray(rows) ||
      !rows.every(
        (row) => isRecord(row) && projection.every((column) => Object.hasOwn(row, column)),
      )
    )
      return { error: `Unexpected Management API response for ${table}` };

    return { rows };
  } catch {
    return { error: `Could not read ${table} from the Management API` };
  }
}
