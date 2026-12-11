import { redirect } from "next/navigation";

export default async function LegacyDeliveryTokenRedirectPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  redirect(`/track/${encodeURIComponent(token)}`);
}
