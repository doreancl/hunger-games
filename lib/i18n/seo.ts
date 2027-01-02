import type { Metadata } from 'next';
import { HOME_FAQ } from '@/lib/home-faq';
import { HREFLANG, LOCALES, OG_LOCALE, ROOT_LOCALE, localeHomePath, type Locale } from './config';

export type FaqEntry = { question: string; answer: string };

const EN_FAQ: FaqEntry[] = [
  {
    question: 'What is this Hunger Games simulator?',
    answer:
      'It is a free online Hunger Games simulator to create survival matches with movie characters or your own custom names, and watch the arena unfold turn by turn.'
  },
  {
    question: 'How do I play the Hunger Games simulator online?',
    answer:
      'Pick characters or start from scratch, build a roster of up to 48 tributes and press Start to watch the arena advance automatically. There is no minimum: with fewer than 2, random tributes join.'
  },
  {
    question: 'Can I use my own names in the simulator?',
    answer:
      'Yes. Use Start from scratch to create a Hunger Games match without any franchise or movie, add your own tribute names and run the simulation.'
  },
  {
    question: 'Is there a random tribute generator?',
    answer:
      'Yes. The dice button instantly creates a random roster of 10 tributes. You can then edit, add or remove names.'
  },
  {
    question: 'Can I edit the roster before the match?',
    answer:
      'Yes. You can rename tributes, add participants, remove characters and reset the roster before starting the simulation.'
  },
  {
    question: 'What happens during a match?',
    answer:
      'The arena moves forward through narrative events that create alliances, rivalries, injuries and eliminations. You can pause playback and follow each tribute’s status.'
  },
  {
    question: 'Does the simulator save my matches?',
    answer:
      'Yes. Matches are saved locally in your browser so you can review them in the history or resume a saved simulation.'
  },
  {
    question: 'Is it free? Which languages are available?',
    answer:
      'Yes, this Hunger Games simulator is free and runs online. It is available in English, Spanish and Portuguese.'
  }
];

const PT_FAQ: FaqEntry[] = [
  {
    question: 'O que é este simulador de Jogos Vorazes?',
    answer:
      'É um simulador de Jogos Vorazes (Hunger Games simulator) online e grátis para criar partidas de sobrevivência com personagens dos filmes ou nomes personalizados e acompanhar a arena turno a turno.'
  },
  {
    question: 'Como jogar o simulador de Jogos Vorazes online?',
    answer:
      'Escolha personagens ou comece do zero, monte um elenco de até 48 tributos e aperte Iniciar para ver a arena avançar automaticamente. Não há mínimo: com menos de 2, entram tributos ao acaso.'
  },
  {
    question: 'Posso usar meus próprios nomes no simulador?',
    answer:
      'Sim. Use Começar do zero para criar um jogo de Jogos Vorazes sem franquia nem filme, adicionar seus próprios nomes e simular a partida.'
  },
  {
    question: 'Existe um gerador de tributos aleatórios?',
    answer:
      'Sim. O botão de dado cria na hora um elenco aleatório de 10 tributos. Depois você pode editar, adicionar ou remover nomes.'
  },
  {
    question: 'Posso editar o elenco antes da partida?',
    answer:
      'Sim. Você pode mudar nomes, adicionar participantes, remover personagens e reiniciar o elenco antes de iniciar a simulação.'
  },
  {
    question: 'O que acontece durante uma partida?',
    answer:
      'A arena avança com eventos narrativos que criam alianças, rivalidades, ferimentos e eliminações. Você pode pausar a reprodução e acompanhar o estado de cada tributo.'
  },
  {
    question: 'O simulador salva minhas partidas?',
    answer:
      'Sim. As partidas ficam salvas localmente no seu navegador para você revisar no histórico ou continuar uma simulação salva.'
  },
  {
    question: 'É grátis e está em português?',
    answer:
      'Sim. Este simulador de Jogos Vorazes é gratuito, funciona online e está disponível em português, espanhol e inglês.'
  }
];

export const HOME_FAQ_BY_LOCALE: Record<Locale, readonly FaqEntry[]> = {
  es: HOME_FAQ,
  en: EN_FAQ,
  pt: PT_FAQ
};

export function buildFaqStructuredData(locale: Locale) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: HREFLANG[locale],
    mainEntity: HOME_FAQ_BY_LOCALE[locale].map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer }
    }))
  };
}

/** hreflang alternates shared by every localized home page. */
export function homeLanguageAlternates(): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of LOCALES) {
    languages[HREFLANG[locale]] = localeHomePath(locale);
  }
  languages['x-default'] = localeHomePath(ROOT_LOCALE);
  return languages;
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://hunger-games.sebecode.com';

type HomeSeoCopy = {
  /** Search result title: keep it under ~60 chars and lead with the main query. */
  title: string;
  /** Search result snippet: 120-158 chars, with a hook. */
  description: string;
  siteName: string;
  /** Big line of the share image. */
  ogHeading: string;
  /** Small line above the heading in the share image. */
  ogTagline: string;
  keywords: string[];
};

// Titles match the top Search Console queries per language
// (es: "simulador de los juegos del hambre ... online / en español").
export const HOME_SEO: Record<Locale, HomeSeoCopy> = {
  es: {
    title: 'Simulador de Los Juegos del Hambre online gratis en español',
    description:
      'Juega gratis y sin registro: arma tus Juegos del Hambre con tus amigos o con personajes de Harry Potter, Marvel y Star Wars, y mira quién sobrevive.',
    siteName: 'Simulador Juegos del Hambre',
    ogHeading: 'Simulador de Los Juegos del Hambre',
    ogTagline: 'GRATIS · ONLINE · EN ESPAÑOL',
    keywords: [
      'simulador de los juegos del hambre',
      'juegos del hambre simulador',
      'los juegos del hambre simulador',
      'simulador juegos del hambre',
      'simulador los juegos del hambre',
      'juegos del hambre online simulador',
      'juegos del hambre juego simulador',
      'juego del hambre simulador',
      'hunger games simulator español',
      'simulador hunger games'
    ]
  },
  en: {
    title: 'Hunger Games Simulator: Free Online',
    description:
      'Free, no sign-up: put your friends or Harry Potter, Marvel and Star Wars characters in the arena and watch who survives, turn by turn.',
    siteName: 'Hunger Games Simulator',
    ogHeading: 'Hunger Games Simulator',
    ogTagline: 'FREE · ONLINE · NO SIGN-UP',
    keywords: [
      'hunger games simulator',
      'hunger games simulator online',
      'hunger games simulator custom names',
      'hunger games generator',
      'random hunger games simulator',
      'tribute simulator'
    ]
  },
  pt: {
    title: 'Simulador de Jogos Vorazes online grátis em português',
    description:
      'Grátis e sem cadastro: coloque seus amigos ou personagens de Harry Potter, Marvel e Star Wars na arena e veja quem sobrevive, turno a turno.',
    siteName: 'Simulador de Jogos Vorazes',
    ogHeading: 'Simulador de Jogos Vorazes',
    ogTagline: 'GRÁTIS · ONLINE · EM PORTUGUÊS',
    keywords: [
      'simulador jogos vorazes',
      'simulador de jogos vorazes',
      'jogos vorazes simulador',
      'hunger games simulator português',
      'simulador hunger games',
      'gerador jogos vorazes'
    ]
  }
};

export function buildLocalizedHomeMetadata(locale: Locale): Metadata {
  const copy = HOME_SEO[locale];
  const path = localeHomePath(locale);
  return {
    title: { absolute: copy.title },
    description: copy.description,
    keywords: copy.keywords,
    alternates: { canonical: path, languages: homeLanguageAlternates() },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url: path,
      siteName: copy.siteName,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((other) => other !== locale).map((other) => OG_LOCALE[other]),
      type: 'website'
    },
    twitter: { card: 'summary_large_image', title: copy.title, description: copy.description }
  };
}

/** Free web game, per language. No aggregateRating: Google penalizes ratings without real reviews. */
export function buildWebApplicationStructuredData(locale: Locale) {
  const copy = HOME_SEO[locale];
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: copy.siteName,
    url: `${SITE_URL}${localeHomePath(locale)}`,
    description: copy.description,
    applicationCategory: 'GameApplication',
    operatingSystem: 'Web',
    browserRequirements: 'Requires JavaScript',
    inLanguage: HREFLANG[locale],
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
  };
}

/**
 * Site name for Google's results. Google reads it from the domain's home page only,
 * so it is emitted on the root (Spanish) home.
 */
export function buildWebSiteStructuredData() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: HOME_SEO[ROOT_LOCALE].siteName,
    alternateName: ['Simulador de Los Juegos del Hambre', 'Juegos del Hambre Simulador'],
    url: `${SITE_URL}/`,
    inLanguage: HREFLANG[ROOT_LOCALE]
  };
}
