import { Metadata } from 'next';
import { legalLang } from '@gitroom/frontend/components/legal/legal.page';
import {
  landingContent,
  LandingPage,
} from '@gitroom/frontend/components/landing/landing.page';

type Props = { searchParams: Promise<{ lang?: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { title, description } =
    landingContent[await legalLang(props.searchParams)];
  return { title, description };
}

export default async function Home(props: Props) {
  return <LandingPage lang={await legalLang(props.searchParams)} />;
}
