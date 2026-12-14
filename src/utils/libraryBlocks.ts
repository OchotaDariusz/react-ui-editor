import type { BootstrapVersion, NodeBlueprint, UiGraphicFramework } from '../types/editor';
import { frameworkSource } from './uiFrameworkEngine';
import type { UiLibraryComponent } from './uiLibrary';

/** Shared content, with classes and native components chosen before insertion. */
export function libraryBlocks(
  framework: Exclude<UiGraphicFramework, 'shadcn'>,
  version: BootstrapVersion,
): UiLibraryComponent[] {
  const sourceLibrary = frameworkSource(framework, version);
  const bs4 = version === '4.6.2';
  const classes = (tailwind: string, bootstrap: string, material: string) =>
    framework === 'tailwind' ? tailwind : framework === 'bootstrap' ? bootstrap : material;
  const mui = (componentTag: string, muiProps: Record<string, string | boolean>) =>
    framework === 'material' ? { materialMeta: { componentTag, muiProps } } : {};

  function card(name: string, ...children: NodeBlueprint[]): NodeBlueprint {
    return {
      name, type: 'Container', sourceLibrary, children, ...mui('Card', { variant: 'outlined' }),
      props: { className: classes(
        'flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm md:p-6',
        'card p-3 p-md-4 text-break', 'studio-card',
      ) },
    };
  }

  function heading(content: string): NodeBlueprint {
    return {
      name: 'Title', type: 'Heading', sourceLibrary, content,
      props: { className: classes('text-xl font-semibold tracking-tight', 'h4 mb-3', 'studio-heading') },
    };
  }

  function text(content: string): NodeBlueprint {
    return {
      name: 'Description', type: 'Text', sourceLibrary, content,
      props: { className: classes('text-sm leading-relaxed text-slate-600', 'text-muted mb-2', 'studio-body') },
    };
  }

  function badge(content: string): NodeBlueprint {
    return {
      name: 'Status', type: 'Badge', sourceLibrary, content, ...mui('Chip', { variant: 'outlined', color: 'primary' }),
      props: { className: classes(
        'self-start rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700',
        'badge align-self-start mb-2 ' + (bs4 ? 'badge-pill badge-primary' : 'rounded-pill bg-primary'), 'studio-inline',
      ) },
    };
  }

  function link(content: string, href: string): NodeBlueprint {
    return {
      name: 'Link', type: 'Text', sourceLibrary, content, htmlAttrs: { href },
      props: { htmlTag: 'a', className: classes(
        'inline-flex min-h-11 items-center self-start text-sm font-medium text-indigo-700 hover:underline',
        'align-self-start py-2', 'studio-body',
      ) },
    };
  }

  function question(content: string, answer: string): NodeBlueprint {
    return {
      name: 'Question', type: 'Container', sourceLibrary,
      props: { htmlTag: 'details', className: classes('border-t border-slate-200', 'border-top', 'studio-body') },
      children: [{
        name: 'Summary', type: 'Text', sourceLibrary, content,
        props: { htmlTag: 'summary', className: classes(
          'cursor-pointer py-3 text-sm font-medium hover:underline',
          bs4 ? 'py-3 font-weight-bold' : 'py-3 fw-bold', 'studio-body',
        ) },
      }, text(answer)],
    };
  }

  const search: NodeBlueprint = {
    name: 'Search', type: 'Container', sourceLibrary, htmlAttrs: { role: 'search', method: 'get' },
    props: { htmlTag: 'form', className: classes(
      'flex min-w-0 flex-col gap-3 md:flex-row md:items-center',
      'd-flex flex-column flex-md-row align-items-md-center', 'studio-stack',
    ) },
    children: [
      {
        type: 'Input', name: 'Search articles', sourceLibrary,
        htmlAttrs: { type: 'search', name: 'q', required: '', 'aria-label': 'Search articles' },
        ...mui('TextField', { label: 'Search articles', variant: 'outlined', size: 'medium', fullWidth: true }),
        props: { placeholder: 'Find an article…', className: classes(
          'min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base',
          'form-control form-control-lg mb-2 mb-md-0 ' + (bs4 ? 'mr-md-2' : 'me-md-2'), 'studio-field',
        ) },
      },
      {
        type: 'Button', name: 'Submit search', content: 'Search', sourceLibrary, htmlAttrs: { type: 'submit' },
        ...mui('Button', { variant: 'contained', color: 'primary', size: 'large' }),
        props: { className: classes(
          'min-h-11 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700',
          'btn btn-lg btn-primary', 'studio-inline',
        ) },
      },
    ],
  };

  return [
    {
      id: framework + '-article-search', name: 'Article search', category: 'forms', categoryLabel: 'Formularze',
      description: 'Search articles with an accessible query field', keywords: 'form search input help center', previewKind: 'newsletter',
      blueprint: card('Help center', heading('How can we help?'), search),
    },
    {
      id: framework + '-event', name: 'Event card', category: 'cards', categoryLabel: 'Karty',
      description: 'Workshop details and registration link', keywords: 'event webinar workshop registration badge', previewKind: 'feature-card',
      blueprint: card('Event', badge('Live workshop'), heading('Design for small screens'),
        text('Thursday, June 12 · 10:00 UTC'), text('Bring a layout and turn it into a mobile prototype.'),
        link('Reserve a seat', '/events/mobile-design')),
    },
    {
      id: framework + '-faq', name: 'Support FAQ', category: 'sections', categoryLabel: 'Sekcje',
      description: 'Expandable answers with native disclosure controls', keywords: 'help faq accordion questions details summary', previewKind: 'feature-card',
      blueprint: card('FAQ', heading('Before you join'),
        question('Do I need a camera?', 'No. You can participate through the workshop chat.'),
        question('Will there be a recording?', 'We email a replay to everyone who registers.'),
        question('Can I share my ticket?', 'Contact the host to transfer your registration.')),
    },
    {
      id: framework + '-contact', name: 'Contact card', category: 'cards', categoryLabel: 'Karty',
      description: 'Availability and direct email and phone links', keywords: 'contact support mailto telephone links', previewKind: 'testimonial',
      blueprint: card('Contact', badge('Weekdays'), heading('Talk to the team'),
        text('Our support team is available from 9:00 to 17:00 UTC.'),
        link('Email support', 'mailto:help@example.com'), link('Call support', 'tel:+12025550148')),
    },
  ];
}
