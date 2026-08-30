import { supabase } from "@/integrations/supabase/client";

/**
 * Auto-completes student assignments when a lesson is finished.
 * 
 * For lesson-type assignments: completes immediately when that lesson is done.
 * For module/course-type assignments: completes when ALL lessons in the module are done.
 */
export async function checkAndCompleteAssignments(userId: string, lessonId: string): Promise<void> {
  try {
    // Get the module for this lesson
    const { data: lesson } = await supabase
      .from("lessons")
      .select("module_id")
      .eq("id", lessonId)
      .maybeSingle();

    if (!lesson?.module_id) return;

    // Get all pending assignments for this student
    const { data: assignments } = await supabase
      .from("student_assignments")
      .select("id, assignment_type, module_id, lesson_id")
      .eq("student_id", userId)
      .eq("is_completed", false);

    if (!assignments || assignments.length === 0) return;

    const toComplete: string[] = [];

    // 1. Direct lesson assignments
    const lessonAssignments = assignments.filter(
      a => a.assignment_type === "lesson" && a.lesson_id === lessonId
    );
    toComplete.push(...lessonAssignments.map(a => a.id));

    // 2. Module/course assignments — check if all lessons in the module are completed
    const moduleAssignments = assignments.filter(
      a => a.assignment_type === "course" && a.module_id === lesson.module_id
    );

    if (moduleAssignments.length > 0) {
      // Get all lessons in this module
      const { data: moduleLessons } = await supabase
        .from("lessons")
        .select("id")
        .eq("module_id", lesson.module_id);

      if (moduleLessons && moduleLessons.length > 0) {
        // Get completed lessons for this user in this module
        const { data: completedProgress } = await supabase
          .from("lesson_progress")
          .select("lesson_id")
          .eq("user_id", userId)
          .in("lesson_id", moduleLessons.map(l => l.id));

        const completedIds = new Set((completedProgress || []).map(p => p.lesson_id));
        // Include the current lesson as completed (it was just finished)
        completedIds.add(lessonId);

        const allDone = moduleLessons.every(l => completedIds.has(l.id));
        if (allDone) {
          toComplete.push(...moduleAssignments.map(a => a.id));
        }
      }
    }

    // Mark assignments as completed
    if (toComplete.length > 0) {
      await supabase
        .from("student_assignments")
        .update({
          is_completed: true,
          completed_at: new Date().toISOString(),
        })
        .in("id", toComplete);
    }
  } catch (error) {
    console.error("Error auto-completing assignments:", error);
  }
}
