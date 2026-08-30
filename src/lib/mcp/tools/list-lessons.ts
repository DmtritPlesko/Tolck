declare const process: { env: Record<string, string | undefined> };

import { createClient } from "@supabase/supabase-js";
import { defineTool, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";

function supabaseForUser(ctx: ToolContext) {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export default defineTool({
  name: "list_lessons",
  title: "List lessons in a course",
  description: "List modules and their lessons for a given course id.",
  inputSchema: {
    course_id: z.string().uuid().describe("Course id (uuid) to list lessons for."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ course_id }, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    }
    const supabase = supabaseForUser(ctx);
    const { data: modules, error: mErr } = await supabase
      .from("modules")
      .select("id, name, order_index")
      .eq("course_id", course_id)
      .order("order_index", { ascending: true });
    if (mErr) return { content: [{ type: "text", text: mErr.message }], isError: true };
    const moduleIds = (modules ?? []).map((m) => m.id);
    const { data: lessons, error: lErr } = moduleIds.length
      ? await supabase
          .from("lessons")
          .select("id, title, description, module_id, order_index")
          .in("module_id", moduleIds)
          .order("order_index", { ascending: true })
      : { data: [], error: null } as const;
    if (lErr) return { content: [{ type: "text", text: lErr.message }], isError: true };
    const result = (modules ?? []).map((m) => ({
      ...m,
      lessons: (lessons ?? []).filter((l) => l.module_id === m.id),
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(result) }],
      structuredContent: { modules: result },
    };
  },
});
