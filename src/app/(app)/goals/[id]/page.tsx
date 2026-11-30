import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { GoalDetail } from "./goal-detail";

export default function GoalPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GoalDetail />
    </Suspense>
  );
}
