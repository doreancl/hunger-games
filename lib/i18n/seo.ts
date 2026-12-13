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
      'Pick characters or start from scratch, build a roster of at least 10 tributes and press Start to watch the arena advance automatically.'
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
      'Escolha personagens ou comece do zero, monte um elenco de pelo menos 10 tributos e aperte Iniciar para ver a arena avançar automaticamente.'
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

type HomeSeoCopy = {
  title: string;
  description: string;
  ogDescription: string;
  siteName: string;
  keywords: string[];
};

const HOME_SEO: Record<Exclude<Locale, 'es'>, HomeSeoCopy> = {
  en: {
    title: 'Hunger Games Simulator – Free online with custom tributes',
    description:
      'Free online Hunger Games simulator: create a survival game, edit tributes, generate a random roster and watch the arena turn by turn.',
    ogDescription:
      'Create Hunger Games matches with an editable roster, custom names and turn-by-turn narration.',
    siteName: 'Hunger Games Simulator',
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
      'Simulador de Jogos Vorazes online em português: crie um jogo de sobrevivência, edite tributos, gere um elenco aleatório e acompanhe a arena turno a turno.',
    ogDescription:
      'Crie partidas de Jogos Vorazes com elenco editável, nomes personalizados e narração turno a turno.',
    siteName: 'Simulador de Jogos Vorazes',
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

export function buildLocalizedHomeMetadata(locale: Exclude<Locale, 'es'>): Metadata {
  const copy = HOME_SEO[locale];
  const path = localeHomePath(locale);
  return {
    title: { absolute: copy.title },
    description: copy.description,
    keywords: copy.keywords,
    alternates: { canonical: path, languages: homeLanguageAlternates() },
    openGraph: {
      title: copy.title,
      description: copy.ogDescription,
      url: path,
      siteName: copy.siteName,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((other) => other !== locale).map((other) => OG_LOCALE[other]),
      type: 'website'
    },
    twitter: { card: 'summary', title: copy.title, description: copy.ogDescription }
  };
}
