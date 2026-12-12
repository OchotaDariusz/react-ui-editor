import type { NodeBlueprint } from '../types/editor';
import { normalizeSearchText } from './editorLogic';
import type { UiLibraryComponent } from './uiLibrary';

export const SECTION_CATEGORIES = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'navigation', label: 'Nawigacja' },
  { id: 'hero', label: 'Hero' },
  { id: 'features', label: 'Funkcje' },
  { id: 'pricing', label: 'Cennik' },
  { id: 'proof', label: 'Opinie' },
  { id: 'contact', label: 'Kontakt i FAQ' },
  { id: 'footer', label: 'Stopka' },
] as const;

export type SectionCategory = (typeof SECTION_CATEGORIES)[number]['id'];

export interface SectionPreset extends UiLibraryComponent {
  sectionCategory: Exclude<SectionCategory, 'all'>;
  previewHeight: number;
}

const box = (name: string, className: string, children: NodeBlueprint[]): NodeBlueprint => ({
  type: 'Container', name, props: { className }, children,
});
const text = (name: string, content: string, className = 'text-base leading-relaxed text-slate-600'): NodeBlueprint => ({
  type: 'Text', name, content, props: { className },
});
const heading = (name: string, content: string, className = 'text-3xl md:text-4xl font-bold tracking-tight text-slate-900'): NodeBlueprint => ({
  type: 'Heading', name, content, props: { className },
});
const badge = (content: string): NodeBlueprint => ({
  type: 'Badge', name: 'Etykieta sekcji', content,
  props: { className: 'inline-flex self-start rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-700' },
});
const button = (content: string, secondary = false): NodeBlueprint => ({
  type: 'Button', name: content, content,
  props: { className: secondary
    ? 'inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors'
    : 'inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors' },
  htmlAttrs: { type: 'button' },
});
const icon = (iconName: string): NodeBlueprint => ({
  type: 'Icon', name: `${iconName} — ikona`,
  props: { iconName, className: 'h-10 w-10 rounded-xl bg-indigo-50 p-2 text-indigo-600' },
});
const section = (name: string, children: NodeBlueprint[], background = 'bg-white'): NodeBlueprint => ({
  ...box(name, `w-full ${background} px-6 py-12 md:px-12 md:py-16`, [
    box('Treść sekcji', 'mx-auto flex w-full max-w-6xl flex-col gap-10', children),
  ]),
  sourceLibrary: 'tailwind',
});
const intro = (eyebrow: string, title: string, description: string) => box(
  'Nagłówek sekcji', 'flex max-w-2xl flex-col items-start gap-4',
  [badge(eyebrow), heading('Tytuł sekcji', title), text('Opis sekcji', description)],
);
const feature = (name: string, description: string, iconName: string) => box(
  name, 'flex flex-col items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6',
  [icon(iconName), heading('Tytuł funkcji', name, 'text-xl font-semibold text-slate-900'), text('Opis funkcji', description, 'text-sm leading-relaxed text-slate-600')],
);
const price = (name: string, amount: string, description: string, features: string[], featured = false) => box(
  `Plan ${name}`,
  featured
    ? 'flex flex-col gap-5 rounded-2xl border-2 border-indigo-600 bg-indigo-50 p-6'
    : 'flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6',
  [
    heading('Nazwa planu', name, 'text-lg font-semibold text-slate-900'),
    text('Opis planu', description, 'text-sm text-slate-600'),
    heading('Cena miesięczna', amount, 'text-4xl font-bold tracking-tight text-slate-900'),
    text('Okres rozliczenia', 'za miesiąc', 'text-xs text-slate-500'),
    ...features.map((item) => text('Funkcja w planie', `✓ ${item}`, 'text-sm text-slate-700')),
    button(`Wybierz ${name}`, !featured),
  ],
);

export const SECTION_PRESETS: SectionPreset[] = [
  {
    id: 'section-navigation', name: 'Nawigacja · Studio', sectionCategory: 'navigation',
    category: 'navigation', categoryLabel: 'Nawigacja', previewKind: 'navbar', previewHeight: 160,
    description: 'Elastyczny nagłówek z marką, menu i przyciskiem.',
    keywords: 'navbar header menu nav brand logo naglowek',
    blueprint: {
      ...box('Nawigacja Studio', 'w-full border-b border-slate-200 bg-white px-6 py-5 md:px-12', [
        box('Pasek nawigacji', 'mx-auto flex max-w-6xl flex-col gap-5 md:flex-row md:items-center md:justify-between', [
          heading('Nazwa marki', 'forma.', 'text-2xl font-bold tracking-tight text-slate-900'),
          box('Elementy menu', 'flex flex-wrap items-center gap-6', [
            text('Menu — produkt', 'Produkt', 'text-sm font-medium text-slate-600'),
            text('Menu — realizacje', 'Realizacje', 'text-sm font-medium text-slate-600'),
            text('Menu — cennik', 'Cennik', 'text-sm font-medium text-slate-600'),
            button('Porozmawiajmy'),
          ]),
        ]),
      ]), sourceLibrary: 'tailwind', htmlAttrs: { role: 'navigation', 'aria-label': 'Główna nawigacja' },
    },
  },
  {
    id: 'section-hero-split', name: 'Hero · Produkt', sectionCategory: 'hero',
    category: 'sections', categoryLabel: 'Hero', previewKind: 'hero-banner', previewHeight: 600,
    description: 'Dwukolumnowe otwarcie z podglądem produktu i dwoma CTA.',
    keywords: 'hero split saas produkt landing start otwarcie',
    blueprint: section('Hero — produkt', [
      box('Układ hero', 'grid grid-cols-1 items-center gap-10 md:grid-cols-2', [
        box('Treść hero', 'flex flex-col items-start gap-6', [
          badge('Od pomysłu do premiery'),
          heading('Główny tytuł', 'Twoje pomysły zasługują na lepszą stronę.', 'text-4xl md:text-5xl font-bold leading-tight tracking-tight text-slate-900'),
          text('Opis produktu', 'Zamień inspirację w gotowy projekt. Twórz wyjątkowe doświadczenia, które rosną razem z Twoim zespołem.'),
          box('Akcje hero', 'flex flex-wrap gap-3', [button('Zacznij tworzyć'), button('Zobacz możliwości', true)]),
          text('Dodatkowa informacja', 'Bez karty kredytowej · Gotowe w kilka minut', 'text-xs text-slate-500'),
        ]),
        box('Podgląd produktu', 'flex flex-col gap-5 rounded-3xl border border-indigo-100 bg-indigo-50 p-6 md:p-8', [
          box('Nagłówek podglądu', 'flex items-center justify-between', [text('Marka produktu', 'forma / workspace', 'text-sm font-semibold text-indigo-900'), badge('Na żywo')]),
          box('Podsumowanie', 'rounded-2xl bg-white p-6 shadow-sm', [
            text('Etykieta wyniku', 'Wszystko na swoim miejscu', 'mb-3 text-sm text-slate-500'),
            heading('Wynik produktu', 'Więcej przestrzeni na dobre pomysły.', 'text-2xl font-bold text-slate-900'),
          ]),
          box('Karty podglądu', 'grid grid-cols-2 gap-3', [
            box('Projekty', 'rounded-2xl bg-white p-5', [icon('Layers'), text('Opis projektów', 'Twoje projekty', 'mt-4 text-sm font-semibold text-slate-900')]),
            box('Zespół', 'rounded-2xl bg-white p-5', [icon('Users'), text('Opis zespołu', 'Jeden zespół', 'mt-4 text-sm font-semibold text-slate-900')]),
          ]),
        ]),
      ]),
    ], 'bg-slate-50'),
  },
  {
    id: 'section-hero-centered', name: 'Hero · Manifest', sectionCategory: 'hero',
    category: 'sections', categoryLabel: 'Hero', previewKind: 'hero-banner', previewHeight: 500,
    description: 'Wyrazista, ciemna sekcja otwierająca z centralnym tytułem.',
    keywords: 'hero center centered dark agency agencja manifest',
    blueprint: section('Hero — manifest', [
      box('Manifest', 'mx-auto flex max-w-3xl flex-col items-center gap-6 text-center', [
        text('Kategoria marki', 'STRATEGIA / DESIGN / TECHNOLOGIA', 'text-xs font-semibold tracking-widest text-indigo-300'),
        heading('Główny tytuł', 'Małe detale. Wielka różnica.', 'text-4xl md:text-6xl font-bold leading-tight tracking-tight text-white'),
        text('Opis marki', 'Łączymy odważne pomysły z przemyślanym designem. Budujemy marki i produkty, które ludzie zapamiętują.', 'max-w-xl text-lg leading-relaxed text-slate-300'),
        box('Akcje manifestu', 'flex flex-wrap justify-center gap-3', [button('Poznaj nasze projekty'), button('O naszym studio', true)]),
      ]),
    ], 'bg-slate-950'),
  },
  {
    id: 'section-feature-grid', name: 'Funkcje · Trzy filary', sectionCategory: 'features',
    category: 'sections', categoryLabel: 'Funkcje', previewKind: 'feature-card', previewHeight: 610,
    description: 'Trzy równe karty funkcji z ikonami i nagłówkiem sekcji.',
    keywords: 'features grid benefits columns zalety funkcje siatka',
    blueprint: section('Funkcje — trzy filary', [
      intro('Zaprojektowane dla Ciebie', 'Mniej przeszkód. Więcej możliwości.', 'Wszystko, czego potrzebujesz, aby przejść od pierwszego szkicu do świetnego efektu.'),
      box('Siatka funkcji', 'grid grid-cols-1 gap-5 md:grid-cols-3', [
        feature('Prosty start', 'Gotowe układy pomagają zacząć. Dostosuj każdy szczegół do swoich potrzeb.', 'Zap'),
        feature('Pełna swoboda', 'Twórz po swojemu. Łącz elementy, zmieniaj style i odkrywaj nowe kierunki.', 'SlidersHorizontal'),
        feature('Wspólny cel', 'Zbierz pomysły zespołu w jednym miejscu i szybciej podejmuj dobre decyzje.', 'Users'),
      ]),
    ]),
  },
  {
    id: 'section-pricing', name: 'Cennik · Trzy plany', sectionCategory: 'pricing',
    category: 'sections', categoryLabel: 'Cennik', previewKind: 'pricing-card', previewHeight: 800,
    description: 'Responsywne plany cenowe z wyróżnionym planem Pro.',
    keywords: 'pricing price plans subscription cena ceny abonament',
    blueprint: section('Cennik — trzy plany', [
      intro('Przejrzyste zasady', 'Plan na każdy etap.', 'Zacznij od tego, czego potrzebujesz dzisiaj. Rozwijaj się we własnym tempie.'),
      box('Plany cenowe', 'grid grid-cols-1 gap-5 md:grid-cols-3', [
        price('Start', '0 zł', 'Na pierwszy projekt i nowe pomysły.', ['1 projekt', 'Podstawowe szablony', 'Eksport projektu']),
        price('Pro', '79 zł', 'Dla twórców gotowych na więcej.', ['Nielimitowane projekty', 'Wszystkie szablony', 'Priorytetowe wsparcie'], true),
        price('Team', '199 zł', 'Wspólna przestrzeń dla zespołu.', ['Wszystko z Pro', '5 członków zespołu', 'Wspólna biblioteka']),
      ]),
    ], 'bg-slate-50'),
  },
  {
    id: 'section-testimonials', name: 'Opinie · Głosy klientów', sectionCategory: 'proof',
    category: 'sections', categoryLabel: 'Opinie', previewKind: 'testimonial', previewHeight: 600,
    description: 'Dwie karty referencji z cytatem, autorem i rolą.',
    keywords: 'testimonials reviews quote clients opinie referencje klienci',
    blueprint: section('Opinie klientów', [
      intro('Historie naszych klientów', 'Dobre projekty zaczynają się od zaufania.', 'Miejsce na prawdziwe historie ludzi, z którymi współpracujesz. Zastąp przykładowe cytaty własnymi referencjami.'),
      box('Karty opinii', 'grid grid-cols-1 gap-5 md:grid-cols-2', [
        box('Pierwsza opinia', 'flex flex-col gap-6 rounded-2xl bg-slate-50 p-8', [
          text('Cytat klienta', '„Tutaj umieść opinię klienta o tym, jak Twój produkt pomógł rozwiązać jego problem.”', 'text-lg font-medium leading-relaxed text-slate-800'),
          text('Autor opinii', 'Imię i nazwisko · Rola, firma', 'text-sm font-semibold text-indigo-600'),
        ]),
        box('Druga opinia', 'flex flex-col gap-6 rounded-2xl bg-slate-50 p-8', [
          text('Cytat klienta', '„Opisz konkretną korzyść ze współpracy i efekt, który był dla klienta najważniejszy.”', 'text-lg font-medium leading-relaxed text-slate-800'),
          text('Autor opinii', 'Imię i nazwisko · Rola, firma', 'text-sm font-semibold text-indigo-600'),
        ]),
      ]),
    ]),
  },
  {
    id: 'section-faq', name: 'FAQ · Jasne odpowiedzi', sectionCategory: 'contact',
    category: 'sections', categoryLabel: 'FAQ', previewKind: 'feature-card', previewHeight: 680,
    description: 'Czytelna sekcja pytań i odpowiedzi w dwóch kolumnach.',
    keywords: 'faq questions answers support pytania odpowiedzi pomoc',
    blueprint: section('Najczęstsze pytania', [
      box('Układ FAQ', 'grid grid-cols-1 gap-10 md:grid-cols-2', [
        intro('Masz pytania?', 'Wszystko, co warto wiedzieć.', 'Zebraliśmy odpowiedzi na najczęściej zadawane pytania. Potrzebujesz więcej informacji? Napisz do nas.'),
        box('Odpowiedzi', 'flex flex-col gap-6', [
          box('Pytanie — start', 'flex flex-col gap-2 border-b border-slate-200 pb-6', [heading('Pytanie', 'Jak rozpocząć współpracę?', 'text-lg font-semibold text-slate-900'), text('Odpowiedź', 'Skontaktuj się z nami i opowiedz o swoim pomyśle. Wspólnie ustalimy najlepszy następny krok.', 'text-sm leading-relaxed text-slate-600')]),
          box('Pytanie — personalizacja', 'flex flex-col gap-2 border-b border-slate-200 pb-6', [heading('Pytanie', 'Czy mogę dostosować projekt?', 'text-lg font-semibold text-slate-900'), text('Odpowiedź', 'Tak. Każdy element można dopasować do marki, potrzeb zespołu i celów projektu.', 'text-sm leading-relaxed text-slate-600')]),
          box('Pytanie — wsparcie', 'flex flex-col gap-2', [heading('Pytanie', 'Gdzie znajdę pomoc?', 'text-lg font-semibold text-slate-900'), text('Odpowiedź', 'Nasz zespół pomoże Ci na każdym etapie. Dodaj tutaj swój adres kontaktowy lub link do pomocy.', 'text-sm leading-relaxed text-slate-600')]),
        ]),
      ]),
    ], 'bg-slate-50'),
  },
  {
    id: 'section-contact', name: 'Kontakt · Porozmawiajmy', sectionCategory: 'contact',
    category: 'sections', categoryLabel: 'Kontakt', previewKind: 'cta-strip', previewHeight: 440,
    description: 'Zaproszenie do kontaktu z danymi i mocnym CTA.',
    keywords: 'contact cta email call action kontakt wezwanie',
    blueprint: section('Kontakt — porozmawiajmy', [
      box('Treść kontaktu', 'grid grid-cols-1 items-center gap-8 md:grid-cols-2', [
        box('Zaproszenie', 'flex flex-col items-start gap-4', [
          text('Etykieta kontaktu', 'ZRÓBMY COŚ DOBREGO', 'text-xs font-semibold tracking-widest text-indigo-200'),
          heading('Tytuł kontaktu', 'Twój następny rozdział zaczyna się tutaj.', 'text-3xl md:text-4xl font-bold tracking-tight text-white'),
          text('Opis kontaktu', 'Opowiedz nam o swoim projekcie. Pomożemy zamienić plan w coś, z czego będziesz dumny.', 'text-base leading-relaxed text-indigo-100'),
        ]),
        box('Dane kontaktowe', 'flex flex-col items-start gap-5 md:items-end', [
          text('Adres email', 'hello@example.com', 'text-2xl font-semibold text-white'),
          text('Czas odpowiedzi', 'Zazwyczaj odpowiadamy w ciągu 1–2 dni.', 'text-sm text-indigo-100'),
          button('Rozpocznij rozmowę', true),
        ]),
      ]),
    ], 'bg-indigo-700'),
  },
  {
    id: 'section-process', name: 'Proces · Od pomysłu do efektu', sectionCategory: 'features',
    category: 'sections', categoryLabel: 'Proces', previewKind: 'feature-card', previewHeight: 610,
    description: 'Trzy kroki pokazujące sposób działania Twojej usługi.',
    keywords: 'process steps how it works proces kroki jak dziala',
    blueprint: section('Proces — trzy kroki', [
      intro('Prosto do celu', 'Dobry proces robi różnicę.', 'Jasny plan, otwarta komunikacja i miejsce na najlepsze pomysły.'),
      box('Kroki procesu', 'grid grid-cols-1 gap-8 md:grid-cols-3', [
        ...[
          ['01', 'Poznajemy potrzeby', 'Zaczynamy od rozmowy. Ustalamy cele i to, co jest najważniejsze dla Twoich odbiorców.'],
          ['02', 'Tworzymy rozwiązanie', 'Łączymy strategię z designem. Sprawdzamy pomysły i dopracowujemy szczegóły.'],
          ['03', 'Wdrażamy i rozwijamy', 'Pomagamy wystartować, mierzymy efekty i szukamy kolejnych możliwości.'],
        ].map(([step, title, description]) => box(`Krok ${step}`, 'flex flex-col gap-4 border-t-2 border-indigo-200 pt-6', [
          text('Numer kroku', step, 'text-sm font-bold text-indigo-600'),
          heading('Nazwa kroku', title, 'text-xl font-semibold text-slate-900'),
          text('Opis kroku', description, 'text-sm leading-relaxed text-slate-600'),
        ])),
      ]),
    ]),
  },
  {
    id: 'section-footer', name: 'Stopka · Na zakończenie', sectionCategory: 'footer',
    category: 'navigation', categoryLabel: 'Stopka', previewKind: 'footer', previewHeight: 430,
    description: 'Rozbudowana stopka z marką, kolumnami i dolnym paskiem.',
    keywords: 'footer bottom links sitemap legal stopka dol',
    blueprint: section('Stopka', [
      box('Kolumny stopki', 'grid grid-cols-1 gap-8 md:grid-cols-3', [
        box('O marce', 'flex flex-col gap-4', [heading('Nazwa marki', 'forma.', 'text-2xl font-bold tracking-tight text-slate-900'), text('Opis marki', 'Dobre pomysły. Przemyślany design. Projekty z charakterem.', 'max-w-xs text-sm leading-relaxed text-slate-600')]),
        box('Produkt', 'flex flex-col gap-3', [heading('Nagłówek kolumny', 'Odkrywaj', 'text-sm font-semibold text-slate-900'), text('Link — funkcje', 'Możliwości', 'text-sm text-slate-600'), text('Link — realizacje', 'Realizacje', 'text-sm text-slate-600'), text('Link — cennik', 'Cennik', 'text-sm text-slate-600')]),
        box('Firma', 'flex flex-col gap-3', [heading('Nagłówek kolumny', 'Bądźmy w kontakcie', 'text-sm font-semibold text-slate-900'), text('Link — email', 'hello@example.com', 'text-sm text-slate-600'), text('Link — o nas', 'O naszym studio', 'text-sm text-slate-600'), text('Link — prywatność', 'Polityka prywatności', 'text-sm text-slate-600')]),
      ]),
      box('Dolny pasek', 'flex flex-col gap-3 border-t border-slate-200 pt-6 md:flex-row md:justify-between', [
        text('Prawa autorskie', '© Twoja marka. Wszystkie prawa zastrzeżone.', 'text-xs text-slate-500'),
        text('Podpis marki', 'Stworzone z dbałością o detale.', 'text-xs text-slate-500'),
      ]),
    ], 'bg-slate-50'),
  },
];

export function filterSectionPresets(category: SectionCategory, query: string): SectionPreset[] {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  return SECTION_PRESETS.filter((item) => {
    if (category !== 'all' && item.sectionCategory !== category) return false;
    const searchable = normalizeSearchText(`${item.name} ${item.description} ${item.keywords} ${item.categoryLabel}`);
    return terms.every((term) => searchable.includes(term));
  });
}
