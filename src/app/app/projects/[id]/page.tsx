import { ProjectSummary } from "./project-summary";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProjectSummary id={(await params).id} />;
}
