import { Suspense } from "react";
import { NewProjectForm } from "@/components/projects/new-project";

export default function Page() {
  return (
    <Suspense>
      <NewProjectForm />
    </Suspense>
  );
}
