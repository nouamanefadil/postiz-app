import { ReactNode } from 'react';
import Link from 'next/link';
import {
  ContactEmail,
  LEGAL,
  LegalLang,
  PublicFrame,
  legalHref,
} from '@gitroom/frontend/components/legal/legal.page';
import { PRIVACY_URL, TERMS_URL } from '@gitroom/helpers/utils/brand';

// Tayra Social: the public website at / (signed-out visitors, see proxy.ts).
// Platform app reviews require a website that describes the service, with the
// Terms and the Privacy Policy visible without opening a menu. Keep every
// statement true for production: platform availability, sign-up, data use.
// English and French must say the same thing: change them together.

interface LandingText {
  title: string;
  description: string;
  heroTitle: string;
  heroText: ReactNode;
  signIn: string;
  contact: string;
  access: ReactNode;
  featuresTitle: string;
  features: { title: string; text: string }[];
  platformsTitle: string;
  platforms: { name: string; status: string }[];
  platformsNote: string;
  tiktokTitle: string;
  tiktokIntro: ReactNode;
  tiktokSteps: { title: string; text: ReactNode }[];
  permissionsTitle: string;
  permissionsIntro: ReactNode;
  permissions: { scope: string; text: string }[];
  dataTitle: string;
  data: ReactNode[];
  aboutTitle: string;
  about: ReactNode;
  legalTitle: string;
  terms: string;
  privacy: string;
  trademarks: string;
}

const en: LandingText = {
  title: 'Tayra Social: social media management by Maison Tayra',
  description:
    'Tayra Social is a web application to plan, schedule and publish social media posts to your own accounts, and to follow their results.',
  heroTitle: 'Plan, schedule and publish your social media posts',
  heroText: (
    <>
      Tayra Social is a web application for managing the social media accounts
      you own or manage: write your posts once, schedule them, publish them to
      your connected accounts and follow how they perform, from one workspace.
    </>
  ),
  signIn: 'Sign in',
  contact: 'Contact us',
  access: (
    <>
      Public sign-up is currently closed: accounts are created on request. To
      request access, write to <ContactEmail />.
    </>
  ),
  featuresTitle: 'What you can do with Tayra Social',
  features: [
    {
      title: 'Calendar and scheduling',
      text: 'Write posts with text, images and videos, choose when they go out, and see everything planned in a calendar.',
    },
    {
      title: 'Publishing to your accounts',
      text: 'Publish to the accounts you connected, at the time you chose, with the settings each platform offers.',
    },
    {
      title: 'Media library and editor',
      text: 'Keep your images and videos in one place and edit images with the built-in editor.',
    },
    {
      title: 'Previews and feedback',
      text: 'Share a preview link of a post so others can see it and comment on it before it is published.',
    },
    {
      title: 'Analytics',
      text: 'See the statistics and comments that the platforms make available for your accounts and posts.',
    },
    {
      title: 'Team workspaces',
      text: 'Work with teammates in a shared workspace, and connect tools through the public API, webhooks and AI assistants you authorise (MCP).',
    },
  ],
  platformsTitle: 'Platforms',
  platforms: [
    {
      name: 'Instagram',
      status:
        'Professional accounts, connected through Meta. In use with Tayra Social.',
    },
    {
      name: 'Facebook',
      status: 'Facebook Pages, connected through Meta.',
    },
    {
      name: 'TikTok',
      status:
        'In testing. Available to users once TikTok has approved the integration.',
    },
  ],
  platformsNote:
    'Each connection is available only while the platform allows Tayra Social to use its API, and some require the platform to approve the application first.',
  tiktokTitle: 'How the TikTok integration works',
  tiktokIntro: (
    <>
      This is how Tayra Social works with TikTok once TikTok has approved the
      integration. It uses TikTok Login Kit to connect your account and the
      TikTok Content Posting API to publish what you ask it to publish.
    </>
  ),
  tiktokSteps: [
    {
      title: 'Connect your TikTok account',
      text: (
        <>
          In Tayra Social, choose <strong>Add Channel › TikTok</strong>. You
          sign in on TikTok&apos;s own page and approve the permissions it
          shows you. Tayra Social never asks for and never receives your TikTok
          password.
        </>
      ),
    },
    {
      title: 'Prepare your post',
      text: (
        <>
          Add a video or photos and write your caption. The TikTok settings
          show the account the post will go to, let you choose who can see it
          from the options TikTok gives for your account (nothing is selected
          for you), whether comments, Duet and Stitch are allowed, and whether
          the content promotes your brand or a third party. TikTok&apos;s Music
          Usage Confirmation is shown before you publish.
        </>
      ),
    },
    {
      title: 'Publish or send as a draft',
      text: (
        <>
          Post directly to your TikTok profile at the time you chose, or send
          the video to your TikTok inbox as a draft and finish it in the TikTok
          app. Nothing is published without your instruction.
        </>
      ),
    },
    {
      title: 'Follow the result',
      text: (
        <>
          After TikTok has processed the post, Tayra Social shows its status
          and a link to it, and the account and video statistics that TikTok
          makes available.
        </>
      ),
    },
    {
      title: 'Disconnect at any time',
      text: (
        <>
          Delete the channel in Tayra Social, and remove Tayra Social&apos;s
          access in the TikTok app (Settings and privacy › Security › Manage
          app permissions).
        </>
      ),
    },
  ],
  permissionsTitle: 'TikTok permissions and why they are needed',
  permissionsIntro: (
    <>
      TikTok shows these permissions before you approve the connection. They
      are described in more detail in the{' '}
      <a href={legalHref('en', PRIVACY_URL, '#platform-data')}>
        Privacy Policy
      </a>
      .
    </>
  ),
  permissions: [
    {
      scope: 'user.info.basic',
      text: 'Show the connected account’s name and avatar.',
    },
    {
      scope: 'user.info.profile',
      text: 'Read the account’s username, used to link to your posts.',
    },
    {
      scope: 'user.info.stats',
      text: 'Show follower, following, like and video counts in Analytics.',
    },
    {
      scope: 'video.list',
      text: 'Find your published videos and show their statistics.',
    },
    {
      scope: 'video.upload',
      text: 'Send a video to your TikTok inbox as a draft.',
    },
    {
      scope: 'video.publish',
      text: 'Publish a post directly to your TikTok profile.',
    },
  ],
  dataTitle: 'Your data',
  data: [
    <>
      Connected accounts are used only to do what you ask: publish your posts,
      read the statistics and comments you view, and keep the connection
      active.
    </>,
    <>
      We do not sell personal data or platform data, and we do not use it for
      advertising.
    </>,
    <>
      You can disconnect an account and delete your Tayra Social account at any
      time. How data is stored, kept and deleted is explained in the{' '}
      <a href={legalHref('en', PRIVACY_URL)}>Privacy Policy</a>.
    </>,
  ],
  aboutTitle: 'Who runs Tayra Social',
  about: (
    <>
      Tayra Social is operated by {LEGAL.operatorName}, an individual, under the
      trading name {LEGAL.tradingName} ({LEGAL.address}). Contact:{' '}
      <ContactEmail />, {LEGAL.phone}.
    </>
  ),
  legalTitle: 'Legal',
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  trademarks:
    'TikTok, Instagram and Facebook are trademarks of their respective owners. Tayra Social is an independent service and is not affiliated with, endorsed or sponsored by TikTok, ByteDance or Meta.',
};

const fr: LandingText = {
  title: 'Tayra Social : gestion des réseaux sociaux par Maison Tayra',
  description:
    'Tayra Social est une application web pour planifier, programmer et publier des publications sur vos propres comptes de réseaux sociaux, et suivre leurs résultats.',
  heroTitle: 'Planifiez, programmez et publiez vos publications',
  heroText: (
    <>
      Tayra Social est une application web de gestion des comptes de réseaux
      sociaux que vous détenez ou gérez : rédigez vos publications une seule
      fois, programmez-les, publiez-les sur vos comptes connectés et suivez
      leurs résultats, depuis un même espace de travail.
    </>
  ),
  signIn: 'Connexion',
  contact: 'Nous contacter',
  access: (
    <>
      L&apos;inscription publique est actuellement fermée : les comptes sont
      créés sur demande. Pour demander un accès, écrivez à <ContactEmail />.
    </>
  ),
  featuresTitle: 'Ce que vous pouvez faire avec Tayra Social',
  features: [
    {
      title: 'Calendrier et programmation',
      text: 'Rédigez des publications avec du texte, des images et des vidéos, choisissez leur date de publication et retrouvez tout dans un calendrier.',
    },
    {
      title: 'Publication sur vos comptes',
      text: 'Publiez sur les comptes que vous avez connectés, au moment choisi, avec les paramètres proposés par chaque plateforme.',
    },
    {
      title: 'Médiathèque et éditeur',
      text: 'Conservez vos images et vidéos au même endroit et retouchez vos images dans l’éditeur intégré.',
    },
    {
      title: 'Aperçus et retours',
      text: 'Partagez un lien d’aperçu d’une publication pour que d’autres puissent la voir et la commenter avant sa publication.',
    },
    {
      title: 'Statistiques',
      text: 'Consultez les statistiques et les commentaires que les plateformes mettent à disposition pour vos comptes et vos publications.',
    },
    {
      title: 'Espaces de travail en équipe',
      text: 'Travaillez avec vos collaborateurs dans un espace partagé et connectez des outils via l’API publique, les webhooks et les assistants d’IA que vous autorisez (MCP).',
    },
  ],
  platformsTitle: 'Plateformes',
  platforms: [
    {
      name: 'Instagram',
      status:
        'Comptes professionnels, connectés via Meta. Utilisé avec Tayra Social.',
    },
    {
      name: 'Facebook',
      status: 'Pages Facebook, connectées via Meta.',
    },
    {
      name: 'TikTok',
      status:
        'En cours de test. Disponible pour les utilisateurs une fois l’intégration approuvée par TikTok.',
    },
  ],
  platformsNote:
    'Chaque connexion n’est disponible que tant que la plateforme autorise Tayra Social à utiliser son API, et certaines exigent d’abord l’approbation de l’application par la plateforme.',
  tiktokTitle: 'Fonctionnement de l’intégration TikTok',
  tiktokIntro: (
    <>
      Voici comment Tayra Social fonctionne avec TikTok une fois
      l&apos;intégration approuvée par TikTok. Il utilise TikTok Login Kit pour
      connecter votre compte et l&apos;API Content Posting de TikTok pour
      publier ce que vous lui demandez de publier.
    </>
  ),
  tiktokSteps: [
    {
      title: 'Connectez votre compte TikTok',
      text: (
        <>
          Dans Tayra Social, choisissez{' '}
          <strong>Ajouter un canal › TikTok</strong>. Vous vous identifiez sur
          la page de TikTok et approuvez les autorisations qu&apos;elle vous
          présente. Tayra Social ne vous demande jamais et ne reçoit jamais
          votre mot de passe TikTok.
        </>
      ),
    },
    {
      title: 'Préparez votre publication',
      text: (
        <>
          Ajoutez une vidéo ou des photos et rédigez votre légende. Les
          paramètres TikTok indiquent le compte de destination, vous laissent
          choisir qui peut voir la publication parmi les options que TikTok
          propose pour votre compte (rien n&apos;est présélectionné), si les
          commentaires, Duet et Stitch sont autorisés, et si le contenu promeut
          votre marque ou un tiers. La confirmation d&apos;utilisation de la
          musique de TikTok est affichée avant la publication.
        </>
      ),
    },
    {
      title: 'Publiez ou envoyez en brouillon',
      text: (
        <>
          Publiez directement sur votre profil TikTok au moment choisi, ou
          envoyez la vidéo dans votre boîte de réception TikTok en brouillon
          pour la finaliser dans l&apos;application TikTok. Rien n&apos;est
          publié sans votre instruction.
        </>
      ),
    },
    {
      title: 'Suivez le résultat',
      text: (
        <>
          Une fois la publication traitée par TikTok, Tayra Social affiche son
          statut et un lien vers elle, ainsi que les statistiques du compte et
          des vidéos que TikTok met à disposition.
        </>
      ),
    },
    {
      title: 'Déconnectez-vous à tout moment',
      text: (
        <>
          Supprimez le canal dans Tayra Social et retirez l&apos;accès de Tayra
          Social dans l&apos;application TikTok (Paramètres et confidentialité ›
          Sécurité › Gérer les autorisations des applications).
        </>
      ),
    },
  ],
  permissionsTitle: 'Autorisations TikTok et leur utilité',
  permissionsIntro: (
    <>
      TikTok présente ces autorisations avant que vous n&apos;approuviez la
      connexion. Elles sont détaillées dans la{' '}
      <a href={legalHref('fr', PRIVACY_URL, '#platform-data')}>
        Politique de confidentialité
      </a>
      .
    </>
  ),
  permissions: [
    {
      scope: 'user.info.basic',
      text: 'Afficher le nom et l’avatar du compte connecté.',
    },
    {
      scope: 'user.info.profile',
      text: 'Lire le nom d’utilisateur du compte, utilisé pour les liens vers vos publications.',
    },
    {
      scope: 'user.info.stats',
      text: 'Afficher les nombres d’abonnés, d’abonnements, de mentions J’aime et de vidéos dans les statistiques.',
    },
    {
      scope: 'video.list',
      text: 'Retrouver vos vidéos publiées et afficher leurs statistiques.',
    },
    {
      scope: 'video.upload',
      text: 'Envoyer une vidéo dans votre boîte de réception TikTok en brouillon.',
    },
    {
      scope: 'video.publish',
      text: 'Publier directement sur votre profil TikTok.',
    },
  ],
  dataTitle: 'Vos données',
  data: [
    <>
      Les comptes connectés servent uniquement à ce que vous demandez : publier
      vos publications, lire les statistiques et commentaires que vous
      consultez, et maintenir la connexion active.
    </>,
    <>
      Nous ne vendons pas les données personnelles ni les données des
      plateformes, et nous ne les utilisons pas à des fins publicitaires.
    </>,
    <>
      Vous pouvez déconnecter un compte et supprimer votre compte Tayra Social
      à tout moment. La conservation et la suppression des données sont
      expliquées dans la{' '}
      <a href={legalHref('fr', PRIVACY_URL)}>Politique de confidentialité</a>.
    </>,
  ],
  aboutTitle: 'Qui exploite Tayra Social',
  about: (
    <>
      Tayra Social est exploité par {LEGAL.operatorName}, personne physique,
      sous le nom commercial {LEGAL.tradingName} ({LEGAL.address}). Contact :{' '}
      <ContactEmail />, {LEGAL.phone}.
    </>
  ),
  legalTitle: 'Informations légales',
  terms: 'Conditions générales d’utilisation',
  privacy: 'Politique de confidentialité',
  trademarks:
    'TikTok, Instagram et Facebook sont des marques de leurs propriétaires respectifs. Tayra Social est un service indépendant, non affilié à TikTok, ByteDance ou Meta, ni approuvé ou sponsorisé par eux.',
};

export const landingContent: Record<LegalLang, LandingText> = { en, fr };

const Section = ({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) => (
  <section
    id={id}
    className="scroll-mt-[24px] border-t border-white/10 py-[40px]"
  >
    <h2 className="mb-[20px] text-[24px] font-[700] text-white">{title}</h2>
    {children}
  </section>
);

export const LandingPage = ({ lang }: { lang: LegalLang }) => {
  const c = landingContent[lang];
  const button =
    'inline-flex items-center rounded-[8px] px-[18px] py-[10px] text-[15px] font-[600] transition-colors';
  return (
    <PublicFrame lang={lang} path="/">
      <div className="text-[16px] leading-[1.7] [&_a]:text-[#E5C97A] [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-white">
        <div className="max-w-[760px] pb-[40px]">
          <div className="mb-[16px] h-[3px] w-[48px] rounded-full bg-[#C9A753]" />
          <h1 className="text-[32px] font-[700] leading-[1.2] tracking-[-0.5px] text-white lg:text-[44px]">
            {c.heroTitle}
          </h1>
          <p className="mt-[16px] text-[17px]">{c.heroText}</p>
          <div className="mt-[24px] flex flex-wrap gap-[12px]">
            <Link
              href="/auth/login"
              className={`${button} bg-[#C9A753] !text-[#111820] !no-underline hover:bg-[#E5C97A]`}
            >
              {c.signIn}
            </Link>
            <a
              href={`mailto:${LEGAL.contactEmail}`}
              className={`${button} !text-white !no-underline ring-1 ring-white/20 hover:ring-white/40`}
            >
              {c.contact}
            </a>
          </div>
          <p className="mt-[16px] text-[14px]">{c.access}</p>
          <p className="mt-[12px] text-[14px]">
            <a href={legalHref(lang, TERMS_URL)}>{c.terms}</a>
            {' · '}
            <a href={legalHref(lang, PRIVACY_URL)}>{c.privacy}</a>
          </p>
        </div>

        <Section id="features" title={c.featuresTitle}>
          <ul className="grid gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
            {c.features.map((f) => (
              <li
                key={f.title}
                className="rounded-[12px] bg-[#18222E] p-[20px] ring-1 ring-white/5"
              >
                <h3 className="mb-[8px] text-[17px] font-[600] text-white">
                  {f.title}
                </h3>
                <p className="text-[15px]">{f.text}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="platforms" title={c.platformsTitle}>
          <ul className="flex flex-col gap-[12px]">
            {c.platforms.map((p) => (
              <li key={p.name} className="max-w-[760px]">
                <strong>{p.name}</strong>: {p.status}
              </li>
            ))}
          </ul>
          <p className="mt-[16px] max-w-[760px] text-[14px]">
            {c.platformsNote}
          </p>
        </Section>

        <Section id="tiktok" title={c.tiktokTitle}>
          <p className="mb-[24px] max-w-[760px]">{c.tiktokIntro}</p>
          <ol className="flex max-w-[760px] flex-col gap-[20px]">
            {c.tiktokSteps.map((step, index) => (
              <li key={step.title} className="flex gap-[16px]">
                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#C9A753]/15 text-[15px] font-[700] text-[#E5C97A] ring-1 ring-[#C9A753]/40">
                  {index + 1}
                </span>
                <div>
                  <h3 className="mb-[4px] text-[17px] font-[600] text-white">
                    {step.title}
                  </h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="tiktok-permissions" title={c.permissionsTitle}>
          <p className="mb-[16px] max-w-[760px]">{c.permissionsIntro}</p>
          <div className="max-w-[760px] overflow-x-auto">
            <table className="w-full text-[14px]">
              <tbody>
                {c.permissions.map((p) => (
                  <tr key={p.scope}>
                    <td className="border-t border-white/10 py-[8px] pe-[16px] align-top">
                      <code className="text-[13px] text-white">{p.scope}</code>
                    </td>
                    <td className="border-t border-white/10 py-[8px] align-top">
                      {p.text}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="data" title={c.dataTitle}>
          <ul className="flex max-w-[760px] list-disc flex-col gap-[8px] ps-[22px]">
            {c.data.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </Section>

        <Section id="about" title={c.aboutTitle}>
          <p className="max-w-[760px]">{c.about}</p>
        </Section>

        <Section id="legal" title={c.legalTitle}>
          <p className="max-w-[760px]">
            <a href={legalHref(lang, TERMS_URL)}>{c.terms}</a>
            {' · '}
            <a href={legalHref(lang, PRIVACY_URL)}>{c.privacy}</a>
          </p>
          <p className="mt-[16px] max-w-[760px] text-[14px]">{c.trademarks}</p>
        </Section>
      </div>
    </PublicFrame>
  );
};
