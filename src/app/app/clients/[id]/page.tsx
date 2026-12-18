import { ClientDetail } from "./client-detail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ClientDetail id={(await params).id} />;
}
