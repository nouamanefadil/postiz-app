export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { BRAND_NAME } from '@gitroom/helpers/utils/brand';
import { ReviewAskLink } from '@gitroom/frontend/components/launches/review.ask.link';

export const metadata: Metadata = {
  title: `${BRAND_NAME} Review`,
  description: '',
};

export default async function Page(props: {
  params: Promise<{
    action: string;
  }>;
}) {
  const { action } = await props.params;
  return <ReviewAskLink action={action} />;
}
