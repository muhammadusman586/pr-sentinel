import type { Metadata } from "next";

import { ReviewDetailView } from "@/components/reviews/review-detail-view";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Review ${id}` };
}

export default async function ReviewDetailPage({ params }: Props) {
  const { id } = await params;
  return <ReviewDetailView id={id} />;
}
