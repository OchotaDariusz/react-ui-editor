import type { PageTemplateDefinition } from '../constants/editorDefaults';
import type { BootstrapVersion, NodeBlueprint, UiGraphicFramework } from '../types/editor';
import { shadcnPrimitive as slot } from './shadcn';
import { frameworkSource } from './uiFrameworkEngine';

const small = 'font-size: .875rem; line-height: 1.55';
const kicker = 'font-size: .75rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase';
const divider = 'border-top: 1px solid currentColor; padding-top: 1rem';

// Author the layout for the active renderer so insertion does not need a lossy framework conversion.
export function frameworkTemplates(
  uiFramework: UiGraphicFramework,
  bootstrapVersion: BootstrapVersion,
): PageTemplateDefinition[] {
  const sourceLibrary = frameworkSource(uiFramework, bootstrapVersion);
  const bootstrap = uiFramework === 'bootstrap';
  const material = uiFramework === 'material';
  const shadcn = uiFramework === 'shadcn';
  const utility = shadcn || uiFramework === 'tailwind';
  const stack = utility ? 'flex min-w-0 flex-col gap-4' : 'studio-stack';
  const row = utility ? 'flex min-w-0 flex-wrap items-center justify-between gap-3' : 'studio-row studio-base-justify-between';
  const columns = utility
    ? 'grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2'
    : 'studio-grid studio-base-grid-cols-1 studio-md-grid-cols-2';
  const threeColumns = columns + (utility ? ' lg:grid-cols-3' : ' studio-lg-grid-cols-3');
  const panel = stack + (utility ? ' p-5 md:p-8' : ' studio-base-p-4 studio-md-p-8');

  function group(name: string, children: NodeBlueprint[], className = stack, htmlTag = 'div', css?: string): NodeBlueprint {
    return {
      name, type: 'Container', sourceLibrary, children,
      props: { className, ...(htmlTag !== 'div' ? { htmlTag } : {}) },
      ...(css ? { customStyleCss: css } : {}),
    };
  }

  function grid(name: string, children: NodeBlueprint[], count: 2 | 3 = 2): NodeBlueprint {
    return { ...group(name, children, count === 3 ? threeColumns : columns, 'section'), type: 'Grid' };
  }

  function text(content: string, css = '', htmlTag = 'p'): NodeBlueprint {
    return {
      name: content.slice(0, 40), type: 'Text', sourceLibrary, content,
      props: htmlTag === 'p' ? {} : { htmlTag },
      customStyleCss: 'margin: 0; overflow-wrap: anywhere; ' + css,
    };
  }

  function heading(content: string, htmlTag = 'h2', css = ''): NodeBlueprint {
    const size = htmlTag === 'h1' ? 'clamp(2rem, 6cqi, 4.5rem)' : '1.375rem';
    return {
      name: content, type: 'Heading', sourceLibrary, content, props: { htmlTag },
      customStyleCss: `margin: 0; overflow-wrap: anywhere; font-size: ${size}; font-weight: 700; letter-spacing: -.04em; line-height: 1.08; ${css}`,
    };
  }

  function link(content: string, href: string): NodeBlueprint {
    return {
      ...text(content, 'display: inline-flex; align-items: center; min-height: 44px; color: inherit; text-decoration: underline; text-underline-offset: .25em', 'a'),
      htmlAttrs: { href },
    };
  }

  function badge(content: string): NodeBlueprint {
    if (shadcn) return slot('badge', content);
    const bootstrapClasses = bootstrapVersion === '4.6.2' ? 'badge badge-pill badge-primary' : 'badge rounded-pill bg-primary';
    return {
      name: 'Badge', type: 'Badge', content, sourceLibrary,
      props: { className: bootstrap ? bootstrapClasses : material ? 'studio-inline' : 'rounded-full bg-[var(--color-primary)] px-3 py-1 text-xs font-medium text-white' },
      ...(material ? { materialMeta: { componentTag: 'Chip' } } : {}),
    };
  }

  function card(name: string, children: NodeBlueprint[]): NodeBlueprint {
    if (shadcn) return { ...slot('card', undefined, children), name };
    const className = bootstrap ? 'card studio-stack p-3' : material ? 'studio-card' : stack + ' rounded-xl border border-slate-200 p-4 shadow-sm';
    return {
      ...group(name, children, className),
      ...(material ? { materialMeta: { componentTag: 'Card', muiProps: { variant: 'outlined' } } } : {}),
    };
  }

  function cardTitle(content: string) {
    return shadcn ? slot('card-title', content) : heading(content);
  }

  function field(name: string, label: string, placeholder: string, type = 'text'): NodeBlueprint {
    const htmlAttrs = { type, name, 'aria-label': label, required: '' };
    const input: NodeBlueprint = shadcn ? slot('input', undefined, undefined, htmlAttrs) : {
      name: label, type: 'Input', sourceLibrary, htmlAttrs,
      props: { className: bootstrap ? 'form-control' : material ? 'studio-field' : 'w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-base' },
      customStyleCss: 'min-height: 44px; min-width: 0',
      ...(material ? { materialMeta: { componentTag: 'TextField', muiProps: { label } } } : {}),
    };
    input.props.placeholder = placeholder;
    if (material) return input; // TextField renders its own label.
    return group(label, [text(label, small, 'strong'), input], stack, 'div', 'gap: .5rem');
  }

  function submit(content: string): NodeBlueprint {
    const htmlAttrs = { type: 'submit' };
    if (shadcn) return slot('button', content, undefined, htmlAttrs);
    return {
      name: 'Submit', type: 'Button', content, sourceLibrary, htmlAttrs,
      props: { className: bootstrap ? 'btn btn-primary' : material ? 'studio-inline studio-phone-w-full' : 'rounded-lg bg-[var(--color-primary)] px-4 py-2 font-semibold text-white' },
      customStyleCss: 'min-height: 44px',
      ...(material ? { materialMeta: { componentTag: 'Button' } } : {}),
    };
  }

  function form(name: string, fields: NodeBlueprint[]): NodeBlueprint {
    return { ...group(name, fields, stack, 'form'), htmlAttrs: { method: 'post' } };
  }

  function details(title: string, description: string): NodeBlueprint {
    if (shadcn) {
      return slot('accordion-item', undefined, [slot('accordion-trigger', title), slot('accordion-content', description)]);
    }
    return group(title, [
      text(title, 'cursor: pointer; font-weight: 600; padding: .875rem 0', 'summary'),
      text(description, small),
    ], '', 'details');
  }

  function page(
    id: string, name: string, description: string, brand: string, edition: string,
    sections: NodeBlueprint[], footer: NodeBlueprint[],
  ): PageTemplateDefinition {
    return {
      id: uiFramework + '-' + id, kind: 'page', name, category: 'Pełna strona', description,
      root: group(name, [
        group('Masthead', [text(brand, 'font-size: 1.25rem; font-weight: 800; letter-spacing: -.045em'), badge(edition)], row, 'header'),
        group('Main', sections, stack, 'main'),
        group('Footer', footer, row, 'footer', divider),
      ]),
    };
  }

  const records = [
    {
      title: 'Afterimage', artist: 'Noa Fields', price: '$28', code: 'SB–01',
      cover: 'radial-gradient(circle at 65% 58%, #ffc649 0 7%, #241920 7.5% 23%, transparent 23.5%), repeating-radial-gradient(circle at 65% 58%, #fa6835 0 9px, #331d25 10px 12px)',
    },
    {
      title: 'Slipstream', artist: 'North Quay', price: '$32', code: 'SB–02',
      cover: 'radial-gradient(ellipse at 68% 32%, #defdbc 0 12%, transparent 12.5%), repeating-linear-gradient(130deg, #1555cb 0 9%, #b7ebfc 9.5% 12%, #18277a 12.5% 17%)',
    },
    {
      title: 'Orchard', artist: 'Lina Moss', price: '$24', code: 'SB–03',
      cover: 'radial-gradient(circle at 50% 50%, #fdc1df 0 20%, transparent 20.5%), radial-gradient(ellipse at 50% 100%, #133524 0 52%, transparent 52.5%), #adcf5b',
    },
  ];
  const shop = page('record-shop', 'Record Shop', 'Sklep z winylami, okładkami CSS i rezerwacją e-mail.',
    'Side B Records', 'Issue 08', [
      group('Storefront', [
        text('Independent vinyl • Portland, OR', kicker),
        heading('On rotation', 'h1'),
        text('Three new pressings, handpicked by our staff. Reserve a copy for in-store pickup.'),
      ], panel, 'section', 'background: #1c1c20; color: #fff8ec; border-radius: 12px'),
      grid('Record collection', records.map(({ title, artist, price, code, cover }) => card(title, [
        group('Album sleeve', [
          text(code, kicker + '; align-self: flex-start; background: #fff8ec; color: #1c1c20; padding: .375rem .625rem'),
        ], stack, 'div', `aspect-ratio: 1; background: ${cover}; border-radius: 6px; padding: .75rem`),
        group('Release', [cardTitle(title), text(artist, small)]),
        group('Order', [
          text(price, 'font-weight: 700'),
          link('Reserve ↗', 'mailto:shop@sideb.example?subject=Reserve%20' + title),
        ], row),
      ])), 3),
    ], [text('Open Wednesday to Sunday, 11am – 6pm', small), link('Contact the shop', 'mailto:shop@sideb.example')]);

  const sessions = [
    ['09.30', 'Objects in motion', 'Eva Chen • Opening keynote'],
    ['11.00', 'Type beyond the grid', 'Mika Sol • Hands-on workshop'],
    ['14.30', 'A smaller web', 'Amir Khan • Panel discussion'],
  ];
  const conference = page('conference', 'Design Conference', 'Program wydarzenia i responsywny formularz zapisów.',
    'Form / Forum', 'In person', [
      group('Event banner', [
        text('14 June • Lisbon, PT', kicker),
        heading('Design in motion', 'h1'),
        text('A one-day gathering for designers and creative developers.'),
      ], panel, 'section', 'background: linear-gradient(105deg, #242b89 40%, transparent), repeating-radial-gradient(circle at 100% 110%, #3542b0 0 15px, #5263da 16px 21px); color: white; border-radius: 12px'),
      grid('Agenda and registration', [
        group('Agenda', [
          heading('The program'),
          ...sessions.map(([time, title, presenter]) => group(title, [
            text(time, kicker), heading(title, 'h3'), text(presenter, small),
          ], stack, 'article', divider + '; gap: .375rem')),
        ], panel, 'section'),
        card('Booking', [
          cardTitle('Join us in Lisbon'),
          text('Free admission. Registration includes lunch and all three sessions.', small),
          form('Register for the event', [
            field('name', 'Full name', 'Alex Morgan'),
            field('email', 'Email address', 'alex@example.com', 'email'),
            submit('Reserve a seat'),
          ]),
        ]),
      ]),
    ], [text('Venue • Rua da Escola, Lisbon', small), link('Accessibility questions', 'mailto:access@formforum.example')]);

  const route = [
    ['08.00', 'Morning at the market', 'Start with coffee at the counter on the north side of Mercado do Bolhão. Head downstairs for fresh fruit and warm bread.'],
    ['12.30', 'Lunch by the river', 'Follow the lanes down to Ribeira. Pick a table facing the water for grilled sardines and a view of the bridge.'],
    ['18.00', 'Golden hour in Gaia', 'Cross the upper deck of the Dom Luís I bridge to Jardim do Morro. Stay on the lawn to watch the lights come on across the Douro.'],
  ];
  const guide = page('city-guide', 'Weekend City Guide', 'Przewodnik z planem spaceru i rozwijanymi wskazówkami.',
    'Field Notes', 'Portugal', [
      grid('Travel feature', [
        group('Introduction', [
          text('City walks / No. 04', kicker),
          heading('A day in Porto', 'h1', 'font-family: Georgia, serif; font-weight: 500'),
          text('A slow walk from the market to the river, with a long lunch along the way.'),
        ], panel, 'section', 'background: #123d36; color: #f9efce; border-radius: 8px; justify-content: center'),
        group('Postcard', [
          text('Douro Valley', kicker + '; color: #133a33'),
        ], panel, 'figure', 'margin: 0; min-height: 14rem; border-radius: 8px; background: radial-gradient(ellipse at 100% 105%, #14524c 0 43%, transparent 43.5%), radial-gradient(ellipse at 0% 112%, #63987c 0 54%, transparent 54.5%), radial-gradient(circle at 65% 35%, #ef7040 0 12%, transparent 12.5%), #fae9be'),
      ]),
      grid('Walking itinerary', route.map(([time, title, detail]) => card(title, [
        text(time, kicker), cardTitle(title), text(detail, small),
      ])), 3),
      group('Plan your walk', [
        heading('Before you go'),
        details('How long is the walk?', 'Allow about an hour of walking, plus time to explore the market and stop for lunch.'),
        details('Can I skip the hills?', 'Take the metro from Bolhão to Jardim do Morro for a shorter route with a view from the bridge.'),
      ], stack, 'section', divider),
    ], [text('Field Notes • Porto, Portugal', small), link('Share a local tip', 'mailto:editor@fieldnotes.example')]);

  if (!shadcn) return [shop, conference, guide];

  const services = [
    ['Web application', '100%', '100%'],
    ['REST API', '99.98%', '76%'],
    ['File delivery', '100%', '100%'],
  ];
  const status = page('status', 'Service Status', 'Dostępność usług, historia incydentów i powiadomienia.',
    'Orbit / Status', 'Public', [
      heading('System status', 'h1'),
      slot('alert', undefined, [
        slot('alert-title', 'All systems operational'),
        slot('alert-description', 'No active incidents. Last checked at 09:45 UTC.'),
      ], { role: 'status' }),
      grid('Service history', services.map(([service, uptime, incident]) => card(service, [
        slot('card-header', undefined, [
          slot('card-title', service),
          slot('card-description', uptime + ' uptime over 30 days'),
        ]),
        group('Uptime history', [
          text('30 days ago', small), text('Today', small),
        ], row, 'div', `padding-top: 2rem; background: repeating-linear-gradient(to right, transparent 0 calc(100% / 30 - 2px), var(--card) calc(100% / 30 - 2px) calc(100% / 30)), linear-gradient(to right, #0d986e ${incident}, #d97706 ${incident} 80%, #0d986e 80%); background-size: 100% 1.5rem; background-repeat: no-repeat`),
      ])), 3),
      grid('History and updates', [
        card('History', [
          slot('card-title', 'Incident history'),
          slot('accordion', undefined, [
            details('8 May • Increased API latency', 'Resolved at 14:12 UTC. Requests returned to normal after we replaced a failing cache node.'),
            details('2 May • Scheduled maintenance', 'Completed at 03:00 UTC. All services stayed available during the database upgrade.'),
          ]),
        ]),
        card('Email updates', [
          slot('card-title', 'Get incident updates'),
          form('Subscribe', [field('email', 'Email address', 'alex@example.com', 'email'), submit('Subscribe')]),
        ]),
      ]),
    ], [text('All times in UTC', small), link('Report an issue', 'mailto:support@orbit.example')]);

  const workspace = page('workspace', 'Workspace Settings', 'Ustawienia zespołu, członkowie i preferencje powiadomień.',
    'Loom House', 'Team plan', [
      heading('Workspace settings', 'h1'),
      grid('Workspace and people', [
        card('Workspace profile', [
          slot('card-header', undefined, [
            slot('card-title', 'General'),
            slot('card-description', 'These details appear on invitations to your workspace.'),
          ]),
          form('Workspace preferences', [
            field('workspace', 'Workspace name', 'Loom House'),
            field('email', 'Reply-to address', 'team@example.com', 'email'),
            ...['Weekly summary', 'New member alerts'].map(label => group(label, [
              text(label, small),
              slot('checkbox', undefined, undefined, { type: 'checkbox', name: label.toLowerCase().replaceAll(' ', '-'), 'aria-label': label }),
            ], row, 'div', 'min-height: 44px')),
            submit('Save changes'),
          ]),
        ]),
        group('People and plan', [
          card('Team', [
            slot('card-title', 'Team members'),
            slot('item-group', undefined, [
              ['Sam Lee', 'Owner', 'SL'], ['Nora Hill', 'Editor', 'NH'], ['Emi Ito', 'Editor', 'EI'],
            ].map(([name, role, initials]) => slot('item', undefined, [
              slot('avatar-fallback', initials),
              slot('item-content', undefined, [slot('item-title', name), slot('item-description', role)]),
            ]))),
          ]),
          card('Seat usage', [
            slot('card-title', '3 of 5 seats used'),
            slot('progress', undefined, [
              { ...slot('progress-indicator'), customStyleCss: 'width: 60%' },
            ], { role: 'progressbar', 'aria-label': 'Seats used', 'aria-valuemin': '0', 'aria-valuemax': '5', 'aria-valuenow': '3' }),
            link('Invite a teammate', 'mailto:?subject=Join%20Loom%20House'),
          ]),
        ]),
      ]),
    ], [text('Loom House • Organization settings', small), link('Contact support', 'mailto:support@loom.example')]);

  return [status, workspace, shop, conference, guide];
}
