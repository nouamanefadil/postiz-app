export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { BRAND_NAME } from '@gitroom/helpers/utils/brand';
import { DeleteAccountLink } from '@gitroom/frontend/components/settings/delete-account.link';
import { MantineWrapper } from '@gitroom/react/helpers/mantine.wrapper';
import { cookies } from 'next/headers';

export const metadata: Metadata = {
  title: `${BRAND_NAME} Delete Account`,
  description: '',
};

export default async function Page(props: {
  params: Promise<{
    token: string;
  }>;
}) {
  const { token } = await props.params;
  const get = (await cookies()).get('auth');
  return (
    <MantineWrapper>
      <DeleteAccountLink token={token} logged={!!get?.name} />
    </MantineWrapper>
  );
}
