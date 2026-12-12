import type { NodeBlueprint, NodesMap } from '../types/editor';
import { isNodeLockedInTree } from './alignAndLock';
import {
  generateId,
  isContainerNodeType,
  normalizeSearchText,
} from './editorLogic';

export type UiLibraryCategoryId =
  | 'all'
  | 'navigation'
  | 'sections'
  | 'cards'
  | 'forms'
  | 'feedback'
  | 'data';

export type UiLibraryPreviewKind =
  | 'navbar'
  | 'breadcrumbs'
  | 'footer'
  | 'hero-banner'
  | 'cta-strip'
  | 'pricing-card'
  | 'metric-card'
  | 'kpi-strip'
  | 'login-card'
  | 'newsletter'
  | 'info-alert'
  | 'success-banner'
  | 'testimonial'
  | 'feature-card';

export interface UiLibraryCategory {
  id: UiLibraryCategoryId;
  label: string;
}

export interface UiLibraryComponent {
  id: string;
  name: string;
  description: string;
  category: Exclude<UiLibraryCategoryId, 'all'>;
  categoryLabel: string;
  keywords: string;
  previewKind: UiLibraryPreviewKind;
  blueprint: NodeBlueprint;
}

export interface LibraryInsertTargetInfo {
  mode: 'inside' | 'after';
  parentId: string;
  parentName: string;
  anchorId: string;
  anchorName: string;
}

export const UI_LIBRARY_CATEGORIES: UiLibraryCategory[] = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'navigation', label: 'Nawigacja' },
  { id: 'sections', label: 'Sekcje' },
  { id: 'cards', label: 'Karty' },
  { id: 'forms', label: 'Formularze' },
  { id: 'feedback', label: 'Alerty' },
  { id: 'data', label: 'Dane' },
];

export const UI_LIBRARY_COMPONENTS: UiLibraryComponent[] = [
  {
    id: 'lib-navbar',
    name: 'Pasek Nawigacji',
    description: 'Logo, linki sekcji i główny przycisk CTA',
    category: 'navigation',
    categoryLabel: 'Nawigacja',
    keywords: 'navbar header menu nav topbar nawigacja logo linki',
    previewKind: 'navbar',
    blueprint: {
      type: 'Container',
      name: 'Navbar',
      htmlAttrs: { role: 'navigation', 'aria-label': 'Główna nawigacja' },
      props: {
        className:
          'w-full px-5 py-3.5 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-row items-center justify-between gap-4',
      },
      children: [
        {
          type: 'Container',
          name: 'Brand Lockup',
          props: { className: 'flex flex-row items-center gap-2 shrink-0' },
          children: [
            {
              type: 'Icon',
              name: 'Brand Icon',
              props: { iconName: 'Rocket', className: 'w-5 h-5 text-blue-600' },
            },
            {
              type: 'Heading',
              name: 'Brand Name',
              content: 'Northstar',
              props: {
                className:
                  'text-base font-bold tracking-tight text-slate-900 whitespace-nowrap',
              },
            },
          ],
        },
        {
          type: 'Container',
          name: 'Nav Links',
          props: { className: 'flex flex-row items-center gap-5' },
          children: [
            {
              type: 'Text',
              name: 'Nav Link 1',
              content: 'Funkcje',
              props: {
                className:
                  'text-sm font-medium text-slate-600 hover:text-slate-900',
              },
            },
            {
              type: 'Text',
              name: 'Nav Link 2',
              content: 'Cennik',
              props: {
                className:
                  'text-sm font-medium text-slate-600 hover:text-slate-900',
              },
            },
            {
              type: 'Text',
              name: 'Nav Link 3',
              content: 'Dokumentacja',
              props: {
                className:
                  'text-sm font-medium text-slate-600 hover:text-slate-900',
              },
            },
          ],
        },
        {
          type: 'Button',
          name: 'Navbar CTA',
          content: 'Rozpocznij',
          props: {
            className:
              'px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors shrink-0',
          },
        },
      ],
    },
  },
  {
    id: 'lib-breadcrumbs',
    name: 'Ścieżka Breadcrumbs',
    description: 'Hierarchiczna nawigacja okruszkowa',
    category: 'navigation',
    categoryLabel: 'Nawigacja',
    keywords: 'breadcrumbs sciezka okruszki nawigacja path trail',
    previewKind: 'breadcrumbs',
    blueprint: {
      type: 'Container',
      name: 'Breadcrumbs',
      htmlAttrs: { role: 'navigation', 'aria-label': 'Ścieżka nawigacji' },
      props: {
        className:
          'w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-row items-center gap-2',
      },
      children: [
        {
          type: 'Icon',
          name: 'Home Icon',
          props: { iconName: 'Home', className: 'w-3.5 h-3.5 text-slate-500' },
        },
        {
          type: 'Text',
          name: 'Crumb Root',
          content: 'Panel',
          props: { className: 'text-xs font-medium text-slate-500' },
        },
        {
          type: 'Text',
          name: 'Crumb Sep 1',
          content: '/',
          props: { className: 'text-xs text-slate-400' },
        },
        {
          type: 'Text',
          name: 'Crumb Section',
          content: 'Projekty',
          props: { className: 'text-xs font-medium text-slate-500' },
        },
        {
          type: 'Text',
          name: 'Crumb Sep 2',
          content: '/',
          props: { className: 'text-xs text-slate-400' },
        },
        {
          type: 'Text',
          name: 'Crumb Current',
          content: 'System UI',
          props: { className: 'text-xs font-semibold text-slate-900' },
        },
      ],
    },
  },
  {
    id: 'lib-metric-card',
    name: 'Karta Metryki KPI',
    description: 'Wartość główna, etykieta i zmiana okresowa',
    category: 'data',
    categoryLabel: 'Dane',
    keywords: 'kpi stat metric statystyka wykres przychod dashboard liczba',
    previewKind: 'metric-card',
    blueprint: {
      type: 'Container',
      name: 'KPI Metric Card',
      props: {
        className:
          'p-5 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col gap-2.5 max-w-xs w-full',
      },
      children: [
        {
          type: 'Container',
          name: 'KPI Header',
          props: {
            className: 'flex flex-row items-center justify-between gap-2',
          },
          children: [
            {
              type: 'Text',
              name: 'KPI Label',
              content: 'Przychód miesięczny (MRR)',
              props: { className: 'text-xs font-medium text-slate-500' },
            },
            {
              type: 'Icon',
              name: 'KPI Icon',
              props: { iconName: 'Zap', className: 'w-4 h-4 text-blue-600' },
            },
          ],
        },
        {
          type: 'Heading',
          name: 'KPI Value',
          content: '48 920 zł',
          props: {
            className:
              'text-2xl font-bold tracking-tight text-slate-900 tabular-nums',
          },
        },
        {
          type: 'Text',
          name: 'KPI Delta',
          content: '+14,2% względem poprzedniego miesiąca',
          props: {
            className: 'text-xs font-medium text-emerald-700 tabular-nums',
          },
        },
      ],
    },
  },
  {
    id: 'lib-kpi-strip',
    name: 'Pasek 3 Statystyk',
    description: 'Trzykolumnowy wiersz wskaźników wydajności',
    category: 'data',
    categoryLabel: 'Dane',
    keywords: 'stats grid kpi metrics dashboard strip pasek dane liczby',
    previewKind: 'kpi-strip',
    blueprint: {
      type: 'Grid',
      name: 'KPI Stats Strip',
      props: {
        className: 'w-full grid grid-cols-3 gap-4 items-stretch',
      },
      children: [
        {
          type: 'Container',
          name: 'Stat Users',
          props: {
            className:
              'p-4 bg-white border border-slate-200 rounded-xl flex flex-col gap-1',
          },
          children: [
            {
              type: 'Text',
              name: 'Users Label',
              content: 'Aktywni użytkownicy',
              props: { className: 'text-xs font-medium text-slate-500' },
            },
            {
              type: 'Heading',
              name: 'Users Metric',
              content: '12 480',
              props: {
                className: 'text-xl font-bold text-slate-900 tabular-nums',
              },
            },
            {
              type: 'Text',
              name: 'Users Trend',
              content: '+8,4% w tym tygodniu',
              props: { className: 'text-[11px] font-medium text-emerald-700' },
            },
          ],
        },
        {
          type: 'Container',
          name: 'Stat Conversion',
          props: {
            className:
              'p-4 bg-white border border-slate-200 rounded-xl flex flex-col gap-1',
          },
          children: [
            {
              type: 'Text',
              name: 'Conversion Label',
              content: 'Współczynnik konwersji',
              props: { className: 'text-xs font-medium text-slate-500' },
            },
            {
              type: 'Heading',
              name: 'Conversion Metric',
              content: '4,85%',
              props: {
                className: 'text-xl font-bold text-slate-900 tabular-nums',
              },
            },
            {
              type: 'Text',
              name: 'Conversion Trend',
              content: '+0,6 pkt proc. m/m',
              props: { className: 'text-[11px] font-medium text-emerald-700' },
            },
          ],
        },
        {
          type: 'Container',
          name: 'Stat Latency',
          props: {
            className:
              'p-4 bg-white border border-slate-200 rounded-xl flex flex-col gap-1',
          },
          children: [
            {
              type: 'Text',
              name: 'Latency Label',
              content: 'Średni czas odpowiedzi',
              props: { className: 'text-xs font-medium text-slate-500' },
            },
            {
              type: 'Heading',
              name: 'Latency Metric',
              content: '118 ms',
              props: {
                className: 'text-xl font-bold text-slate-900 tabular-nums',
              },
            },
            {
              type: 'Text',
              name: 'Latency Trend',
              content: 'Stabilny w 99,98% SLA',
              props: { className: 'text-[11px] font-medium text-slate-500' },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'lib-login-card',
    name: 'Karta Logowania',
    description: 'Formularz z polami e-mail, hasło i przyciskiem',
    category: 'forms',
    categoryLabel: 'Formularze',
    keywords: 'login auth sign in formularz logowanie haslo email konto',
    previewKind: 'login-card',
    blueprint: {
      type: 'Container',
      name: 'Login Card',
      htmlAttrs: { role: 'form', 'aria-label': 'Formularz logowania' },
      props: {
        className:
          'p-6 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col gap-4 max-w-md w-full',
      },
      children: [
        {
          type: 'Container',
          name: 'Login Header',
          props: { className: 'flex flex-col gap-1' },
          children: [
            {
              type: 'Heading',
              name: 'Login Title',
              content: 'Zaloguj się do konta',
              props: {
                className: 'text-lg font-bold tracking-tight text-slate-900',
              },
            },
            {
              type: 'Text',
              name: 'Login Subtitle',
              content: 'Wpisz adres e-mail i hasło, aby kontynuować pracę.',
              props: { className: 'text-xs text-slate-500' },
            },
          ],
        },
        {
          type: 'Input',
          name: 'Email Field',
          htmlAttrs: { 'aria-label': 'Adres e-mail' },
          props: {
            placeholder: 'jan.kowalski@firma.pl',
            className:
              'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400',
          },
        },
        {
          type: 'Input',
          name: 'Password Field',
          htmlAttrs: { 'aria-label': 'Hasło' },
          props: {
            placeholder: 'Hasło (min. 8 znaków)',
            className:
              'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400',
          },
        },
        {
          type: 'Button',
          name: 'Login Submit',
          content: 'Zaloguj się',
          props: {
            className:
              'w-full px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors text-center',
          },
        },
      ],
    },
  },
  {
    id: 'lib-newsletter',
    name: 'Formularz Newslettera',
    description: 'Zapis na listę e-mail w układzie poziomym',
    category: 'forms',
    categoryLabel: 'Formularze',
    keywords: 'newsletter email subscribe subskrypcja zapisz formularz lead',
    previewKind: 'newsletter',
    blueprint: {
      type: 'Container',
      name: 'Newsletter Signup',
      htmlAttrs: { role: 'region', 'aria-label': 'Zapis do newslettera' },
      props: {
        className:
          'w-full p-5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-3',
      },
      children: [
        {
          type: 'Container',
          name: 'Newsletter Copy',
          props: { className: 'flex flex-col gap-1' },
          children: [
            {
              type: 'Heading',
              name: 'Newsletter Heading',
              content: 'Cotygodniowe podsumowanie produktowe',
              props: { className: 'text-base font-bold text-slate-900' },
            },
            {
              type: 'Text',
              name: 'Newsletter Text',
              content:
                'Konkretne wskazówki projektowe i nowe szablony raz w tygodniu, bez spamu.',
              props: { className: 'text-xs text-slate-600' },
            },
          ],
        },
        {
          type: 'Container',
          name: 'Newsletter Row',
          props: { className: 'flex flex-row items-center gap-2' },
          children: [
            {
              type: 'Input',
              name: 'Newsletter Email',
              htmlAttrs: { 'aria-label': 'Twój adres e-mail' },
              props: {
                placeholder: 'Wpisz swój e-mail...',
                className:
                  'flex-1 px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400',
              },
            },
            {
              type: 'Button',
              name: 'Newsletter Submit',
              content: 'Zapisz się',
              props: {
                className:
                  'px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors shrink-0',
              },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'lib-info-alert',
    name: 'Alert Informacyjny',
    description: 'Komunikat statusu z ikoną, opisem i akcją',
    category: 'feedback',
    categoryLabel: 'Alerty',
    keywords: 'alert info callout notice powiadomienie komunikat baner',
    previewKind: 'info-alert',
    blueprint: {
      type: 'Container',
      name: 'Info Alert',
      htmlAttrs: { role: 'status', 'aria-label': 'Komunikat informacyjny' },
      props: {
        className:
          'w-full p-4 bg-blue-50 border border-blue-200 rounded-xl flex flex-row items-start justify-between gap-3',
      },
      children: [
        {
          type: 'Container',
          name: 'Alert Content',
          props: { className: 'flex flex-row items-start gap-3 flex-1' },
          children: [
            {
              type: 'Icon',
              name: 'Alert Info Icon',
              props: {
                iconName: 'Info',
                className: 'w-5 h-5 text-blue-600 shrink-0 mt-0.5',
              },
            },
            {
              type: 'Container',
              name: 'Alert Text Group',
              props: { className: 'flex flex-col gap-0.5' },
              children: [
                {
                  type: 'Heading',
                  name: 'Alert Title',
                  content: 'Dostępna nowa wersja systemu',
                  props: { className: 'text-sm font-semibold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Alert Body',
                  content:
                    'Dodaliśmy automatyczne prowadnice wyrównania oraz eksport atrybutów ARIA.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
              ],
            },
          ],
        },
        {
          type: 'Button',
          name: 'Alert Action',
          content: 'Szczegóły',
          props: {
            className:
              'px-3 py-1.5 bg-white border border-blue-200 text-blue-700 text-xs font-semibold rounded-lg hover:bg-blue-100 transition-colors shrink-0',
          },
        },
      ],
    },
  },
  {
    id: 'lib-success-banner',
    name: 'Baner Potwierdzenia',
    description: 'Komunikat o pomyślnie zakończonej operacji',
    category: 'feedback',
    categoryLabel: 'Alerty',
    keywords: 'success toast banner potwierdzenie sukces gotowe status',
    previewKind: 'success-banner',
    blueprint: {
      type: 'Container',
      name: 'Success Banner',
      htmlAttrs: { role: 'status', 'aria-label': 'Potwierdzenie publikacji' },
      props: {
        className:
          'w-full p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-row items-center justify-between gap-3',
      },
      children: [
        {
          type: 'Container',
          name: 'Success Info',
          props: { className: 'flex flex-row items-center gap-3' },
          children: [
            {
              type: 'Icon',
              name: 'Success Icon',
              props: {
                iconName: 'CheckCircle2',
                className: 'w-5 h-5 text-emerald-600 shrink-0',
              },
            },
            {
              type: 'Container',
              name: 'Success Text',
              props: { className: 'flex flex-col gap-0.5' },
              children: [
                {
                  type: 'Heading',
                  name: 'Success Title',
                  content: 'Projekt został opublikowany',
                  props: {
                    className: 'text-sm font-semibold text-emerald-950',
                  },
                },
                {
                  type: 'Text',
                  name: 'Success Subtitle',
                  content:
                    'Wszystkie zmiany są już widoczne pod adresem produkcyjnym.',
                  props: { className: 'text-xs text-emerald-800' },
                },
              ],
            },
          ],
        },
        {
          type: 'Button',
          name: 'Success CTA',
          content: 'Otwórz podgląd',
          props: {
            className:
              'px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors shrink-0',
          },
        },
      ],
    },
  },
  {
    id: 'lib-testimonial',
    name: 'Karta Opinii Klienta',
    description: 'Cytat z oceną gwiazdkową i podpisem autora',
    category: 'cards',
    categoryLabel: 'Karty',
    keywords: 'testimonial opinia recenzja cytat review klient card karta',
    previewKind: 'testimonial',
    blueprint: {
      type: 'Container',
      name: 'Testimonial Card',
      props: {
        className:
          'p-5 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col gap-3.5 max-w-md w-full',
      },
      children: [
        {
          type: 'Container',
          name: 'Rating Stars',
          props: { className: 'flex flex-row items-center gap-1' },
          children: [
            {
              type: 'Icon',
              name: 'Star 1',
              props: { iconName: 'Star', className: 'w-4 h-4 text-amber-500' },
            },
            {
              type: 'Icon',
              name: 'Star 2',
              props: { iconName: 'Star', className: 'w-4 h-4 text-amber-500' },
            },
            {
              type: 'Icon',
              name: 'Star 3',
              props: { iconName: 'Star', className: 'w-4 h-4 text-amber-500' },
            },
            {
              type: 'Icon',
              name: 'Star 4',
              props: { iconName: 'Star', className: 'w-4 h-4 text-amber-500' },
            },
            {
              type: 'Icon',
              name: 'Star 5',
              props: { iconName: 'Star', className: 'w-4 h-4 text-amber-500' },
            },
          ],
        },
        {
          type: 'Text',
          name: 'Testimonial Quote',
          content:
            '„Skróciliśmy czas przygotowania makiet i eksportu komponentów React z trzech dni do niespełna dwóch godzin.”',
          props: { className: 'text-sm text-slate-700 leading-relaxed' },
        },
        {
          type: 'Container',
          name: 'Testimonial Author',
          props: {
            className: 'pt-2 border-t border-slate-100 flex flex-col gap-0.5',
          },
          children: [
            {
              type: 'Heading',
              name: 'Author Name',
              content: 'Anna Kowalska',
              props: { className: 'text-xs font-bold text-slate-900' },
            },
            {
              type: 'Text',
              name: 'Author Role',
              content: 'Head of Product · Northstar Labs',
              props: { className: 'text-[11px] text-slate-500' },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'lib-feature-card',
    name: 'Karta Funkcji',
    description: 'Ikona, tytuł możliwości, opis i link akcji',
    category: 'cards',
    categoryLabel: 'Karty',
    keywords: 'feature card funkcja kafelek opis ikona benefit karta',
    previewKind: 'feature-card',
    blueprint: {
      type: 'Container',
      name: 'Feature Card',
      props: {
        className:
          'p-5 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col items-start gap-3 max-w-sm w-full',
      },
      children: [
        {
          type: 'Container',
          name: 'Feature Icon Wrap',
          props: {
            className:
              'w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center',
          },
          children: [
            {
              type: 'Icon',
              name: 'Feature Icon',
              props: { iconName: 'Shield', className: 'w-5 h-5 text-blue-600' },
            },
          ],
        },
        {
          type: 'Heading',
          name: 'Feature Title',
          content: 'Bezpieczne wdrożenia',
          props: { className: 'text-base font-bold text-slate-900' },
        },
        {
          type: 'Text',
          name: 'Feature Description',
          content:
            'Każdy eksportowany komponent zachowuje spójne klasy Tailwind oraz strukturę dostępną dla czytników ekranu.',
          props: { className: 'text-xs text-slate-600 leading-relaxed' },
        },
        {
          type: 'Button',
          name: 'Feature CTA',
          content: 'Dowiedz się więcej',
          props: {
            className:
              'px-3.5 py-1.5 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors',
          },
        },
      ],
    },
  },
  {
    id: 'lib-hero-banner',
    name: 'Sekcja Hero CTA',
    description: 'Odznaka nowości, nagłówek, opis i dwa przyciski akcji',
    category: 'sections',
    categoryLabel: 'Sekcje',
    keywords: 'hero banner landing headline cta sekcja startowa header',
    previewKind: 'hero-banner',
    blueprint: {
      type: 'Container',
      name: 'Hero Banner',
      htmlAttrs: { role: 'region', 'aria-label': 'Sekcja główna Hero' },
      props: {
        className:
          'w-full px-6 py-8 bg-gradient-to-br from-slate-50 to-blue-50 border border-slate-200 rounded-2xl flex flex-col items-start gap-4',
      },
      children: [
        {
          type: 'Badge',
          name: 'Hero Eyebrow',
          content: 'Nowa platforma UI',
          props: {
            className:
              'px-2.5 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full',
          },
        },
        {
          type: 'Heading',
          name: 'Hero Headline',
          content: 'Projektuj interfejsy szybciej niż kiedykolwiek',
          props: {
            className:
              'text-2xl font-extrabold tracking-tight text-slate-900 max-w-xl',
          },
        },
        {
          type: 'Text',
          name: 'Hero Subcopy',
          content:
            'Łącz gotowe bloki Tailwind CSS i eksportuj czysty kod React lub HTML5 jednym kliknięciem.',
          props: { className: 'text-sm text-slate-600 max-w-lg leading-relaxed' },
        },
        {
          type: 'Container',
          name: 'Hero Actions',
          props: { className: 'flex flex-row items-center gap-3 pt-1' },
          children: [
            {
              type: 'Button',
              name: 'Hero Primary CTA',
              content: 'Rozpocznij za darmo',
              props: {
                className:
                  'px-4 py-2.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors',
              },
            },
            {
              type: 'Button',
              name: 'Hero Secondary CTA',
              content: 'Zobacz demo',
              props: {
                className:
                  'px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors',
              },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'lib-pricing-card',
    name: 'Karta Cennika Pro',
    description: 'Plan subskrypcji z ceną, listą zalet i CTA',
    category: 'cards',
    categoryLabel: 'Karty',
    keywords: 'pricing cennik plan subskrypcja oferta pro card karta',
    previewKind: 'pricing-card',
    blueprint: {
      type: 'Container',
      name: 'Pricing Card Pro',
      props: {
        className:
          'p-6 bg-white border-2 border-blue-600 rounded-2xl shadow-md flex flex-col gap-4 max-w-sm w-full',
      },
      children: [
        {
          type: 'Container',
          name: 'Plan Header',
          props: {
            className: 'flex flex-row items-center justify-between gap-2',
          },
          children: [
            {
              type: 'Heading',
              name: 'Plan Name',
              content: 'Plan Pro',
              props: { className: 'text-base font-bold text-slate-900' },
            },
            {
              type: 'Badge',
              name: 'Plan Badge',
              content: 'Najpopularniejszy',
              props: {
                className:
                  'px-2.5 py-0.5 bg-blue-50 text-blue-700 text-[11px] font-semibold rounded-full',
              },
            },
          ],
        },
        {
          type: 'Heading',
          name: 'Plan Price',
          content: '79 zł / mies.',
          props: {
            className: 'text-2xl font-extrabold text-slate-900 tabular-nums',
          },
        },
        {
          type: 'Container',
          name: 'Plan Features',
          props: { className: 'flex flex-col gap-2 py-1' },
          children: [
            {
              type: 'Container',
              name: 'Plan Feature 1',
              props: { className: 'flex flex-row items-center gap-2' },
              children: [
                {
                  type: 'Icon',
                  name: 'Check 1',
                  props: {
                    iconName: 'Check',
                    className: 'w-4 h-4 text-emerald-600 shrink-0',
                  },
                },
                {
                  type: 'Text',
                  name: 'Feature 1 Label',
                  content: 'Nielimitowane projekty i eksport React/HTML',
                  props: { className: 'text-xs text-slate-600' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Plan Feature 2',
              props: { className: 'flex flex-row items-center gap-2' },
              children: [
                {
                  type: 'Icon',
                  name: 'Check 2',
                  props: {
                    iconName: 'Check',
                    className: 'w-4 h-4 text-emerald-600 shrink-0',
                  },
                },
                {
                  type: 'Text',
                  name: 'Feature 2 Label',
                  content: 'Własne tokeny motywu i biblioteka wariantów',
                  props: { className: 'text-xs text-slate-600' },
                },
              ],
            },
          ],
        },
        {
          type: 'Button',
          name: 'Plan CTA',
          content: 'Wybierz Plan Pro',
          props: {
            className:
              'w-full px-4 py-2.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors text-center',
          },
        },
      ],
    },
  },
  {
    id: 'lib-cta-strip',
    name: 'Baner Wezwania CTA',
    description: 'Kontrastowy pasek konwersji z przyciskiem akcji',
    category: 'sections',
    categoryLabel: 'Sekcje',
    keywords: 'cta call to action banner sekcja dark konwersja baner',
    previewKind: 'cta-strip',
    blueprint: {
      type: 'Container',
      name: 'CTA Strip',
      htmlAttrs: { role: 'region', 'aria-label': 'Wezwanie do działania' },
      props: {
        className:
          'w-full px-6 py-5 bg-slate-900 rounded-2xl flex flex-row items-center justify-between gap-4',
      },
      children: [
        {
          type: 'Container',
          name: 'CTA Text Group',
          props: { className: 'flex flex-col gap-1' },
          children: [
            {
              type: 'Heading',
              name: 'CTA Headline',
              content: 'Gotowy na pierwszą publikację?',
              props: { className: 'text-base font-bold text-white' },
            },
            {
              type: 'Text',
              name: 'CTA Subtitle',
              content: 'Skonfiguruj motyw i wyeksportuj projekt w minutę.',
              props: { className: 'text-xs text-slate-300' },
            },
          ],
        },
        {
          type: 'Button',
          name: 'CTA Action Button',
          content: 'Uruchom teraz',
          props: {
            className:
              'px-4 py-2 bg-white text-slate-900 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors shrink-0',
          },
        },
      ],
    },
  },
  {
    id: 'lib-footer',
    name: 'Stopka Strony',
    description: 'Marka, prawa autorskie i linki nawigacyjne stopki',
    category: 'navigation',
    categoryLabel: 'Nawigacja',
    keywords: 'footer stopka nawigacja links copyright dol strony',
    previewKind: 'footer',
    blueprint: {
      type: 'Container',
      name: 'Site Footer',
      htmlAttrs: { role: 'contentinfo', 'aria-label': 'Stopka strony' },
      props: {
        className:
          'w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-row items-center justify-between gap-4',
      },
      children: [
        {
          type: 'Container',
          name: 'Footer Brand',
          props: { className: 'flex flex-row items-center gap-2' },
          children: [
            {
              type: 'Icon',
              name: 'Footer Globe',
              props: { iconName: 'Globe', className: 'w-4 h-4 text-slate-500' },
            },
            {
              type: 'Text',
              name: 'Footer Copy',
              content: '© 2026 Northstar Studio',
              props: { className: 'text-xs font-medium text-slate-600' },
            },
          ],
        },
        {
          type: 'Container',
          name: 'Footer Links',
          props: { className: 'flex flex-row items-center gap-4' },
          children: [
            {
              type: 'Text',
              name: 'Footer Privacy',
              content: 'Prywatność',
              props: { className: 'text-xs text-slate-500 hover:text-slate-900' },
            },
            {
              type: 'Text',
              name: 'Footer Terms',
              content: 'Regulamin',
              props: { className: 'text-xs text-slate-500 hover:text-slate-900' },
            },
            {
              type: 'Text',
              name: 'Footer Contact',
              content: 'Kontakt',
              props: { className: 'text-xs text-slate-500 hover:text-slate-900' },
            },
          ],
        },
      ],
    },
  },
];

export const countBlueprintNodes = (bp: NodeBlueprint): number => {
  const children = bp.children || [];
  return 1 + children.reduce((sum, child) => sum + countBlueprintNodes(child), 0);
};

export const filterLibraryComponents = (
  items: readonly UiLibraryComponent[],
  category: UiLibraryCategoryId,
  query: string
): UiLibraryComponent[] => {
  const normalized = normalizeSearchText(query);
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (!normalized) return true;
    const haystack = normalizeSearchText(
      `${item.name} ${item.description} ${item.categoryLabel} ${item.keywords}`
    );
    return haystack.includes(normalized);
  });
};

export const describeLibraryInsertTarget = (
  nodes: NodesMap,
  selectedId: string
): LibraryInsertTargetInfo => {
  const selected = nodes[selectedId];
  const rootNode = nodes.root;
  const rootName = rootNode?.name || 'Root Canvas';

  if (!selected) {
    return {
      mode: 'inside',
      parentId: 'root',
      parentName: rootName,
      anchorId: 'root',
      anchorName: rootName,
    };
  }

  if (isContainerNodeType(selected.type)) {
    const label = selected.name || selected.type;
    return {
      mode: 'inside',
      parentId: selected.id,
      parentName: label,
      anchorId: selected.id,
      anchorName: label,
    };
  }

  const parentId =
    selected.parentId && nodes[selected.parentId] ? selected.parentId : 'root';
  const parent = nodes[parentId];
  return {
    mode: 'after',
    parentId,
    parentName: parent?.name || parent?.type || rootName,
    anchorId: selected.id,
    anchorName: selected.name || selected.type,
  };
};

/**
 * Inserts a predefined UI library component blueprint at the currently selected node:
 * - If the selected node is a container (Container/Grid), appends inside it.
 * - If the selected node is a leaf element, inserts immediately after it in its parent.
 */
export const insertLibraryComponentAtSelection = (
  prev: NodesMap,
  selectedId: string,
  blueprint: NodeBlueprint,
  idFactory: () => string = generateId
): { nodes: NodesMap; createdId: string | null } => {
  const target = describeLibraryInsertTarget(prev, selectedId);
  const parent = prev[target.parentId];
  if (!parent || !isContainerNodeType(parent.type) || isNodeLockedInTree(prev, target.parentId)) {
    return { nodes: prev, createdId: null };
  }

  const nextNodes: NodesMap = { ...prev };

  const instantiate = (bp: NodeBlueprint, parentId: string): string => {
    const newId = idFactory();
    const childIds = (bp.children || []).map((childBp) =>
      instantiate(childBp, newId)
    );
    nextNodes[newId] = {
      id: newId,
      type: bp.type,
      name: bp.name,
      ...(bp.variant !== undefined ? { variant: bp.variant } : {}),
      ...(bp.content !== undefined ? { content: bp.content } : {}),
      ...(bp.hidden ? { hidden: true } : {}),
      parentId,
      props: { ...bp.props },
      ...(bp.themeOverrides && Object.keys(bp.themeOverrides).length > 0
        ? { themeOverrides: { ...bp.themeOverrides } }
        : {}),
      ...(bp.customStyleCss !== undefined
        ? { customStyleCss: bp.customStyleCss }
        : {}),
      ...(bp.htmlAttrs && Object.keys(bp.htmlAttrs).length > 0
        ? { htmlAttrs: { ...bp.htmlAttrs } }
        : {}),
      ...(bp.sourceLibrary ? { sourceLibrary: bp.sourceLibrary } : {}),
      ...(bp.materialMeta
        ? {
            materialMeta: {
              ...bp.materialMeta,
              ...(bp.materialMeta.muiProps
                ? { muiProps: { ...bp.materialMeta.muiProps } }
                : {}),
              ...(bp.materialMeta.slotOverrides
                ? { slotOverrides: { ...bp.materialMeta.slotOverrides } }
                : {}),
              ...(bp.materialMeta.mdTokens
                ? { mdTokens: { ...bp.materialMeta.mdTokens } }
                : {}),
            },
          }
        : {}),
      children: childIds,
    };
    return newId;
  };

  const createdId = instantiate(blueprint, target.parentId);
  const nextChildren = [...parent.children];

  if (target.mode === 'after') {
    const anchorIndex = nextChildren.indexOf(target.anchorId);
    if (anchorIndex !== -1) {
      nextChildren.splice(anchorIndex + 1, 0, createdId);
    } else {
      nextChildren.push(createdId);
    }
  } else {
    nextChildren.push(createdId);
  }

  nextNodes[target.parentId] = {
    ...parent,
    children: nextChildren,
  };

  return { nodes: nextNodes, createdId };
};
