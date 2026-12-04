import { RequestContent } from "@/components/bag";
export const metadata = { title: "Your request" };
export default async function RequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RequestContent id={id} />;
}
