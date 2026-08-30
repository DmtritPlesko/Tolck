import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listCourses from "./tools/list-courses";
import listLessons from "./tools/list-lessons";
import listDictionary from "./tools/list-dictionary";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "tolk-mcp",
  title: "Tolk Language Learning",
  version: "0.1.0",
  instructions:
    "Access the signed-in user's Tolk language-learning data. Use `list_courses` to discover their courses, `list_lessons` to inspect a course structure, and `list_dictionary` to read saved vocabulary.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listCourses, listLessons, listDictionary],
});
