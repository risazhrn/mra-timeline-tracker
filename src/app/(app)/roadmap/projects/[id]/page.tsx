import { Suspense } from "react";
import { ProjectDetail } from "@/components/ProjectDetail";
import { Loading } from "@/components/ui";

export default function ProjectDetailPage({ params }: PageProps<"/roadmap/projects/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectDetail id={id} />;
}
