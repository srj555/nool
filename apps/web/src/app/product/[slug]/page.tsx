import { ProductContent } from "@/components/catalogue";
export const metadata = { title: "Discover a piece" };
export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductContent slug={slug} />;
}
