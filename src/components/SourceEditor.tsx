import { useEffect, useRef } from 'react';
import { basicSetup, EditorView } from 'codemirror';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';

export default function SourceEditor({ value, language, onChange }: { value: string; language: 'html' | 'css' | 'js'; onChange: (value: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    const editor = new EditorView({ parent: host.current!, doc: value, extensions: [basicSetup, language === 'html' ? html() : language === 'css' ? css() : javascript(), EditorView.lineWrapping,
      EditorView.theme({ '&': { height: '100%', fontSize: '13px' }, '.cm-scroller': { overflow: 'auto', fontFamily: 'ui-monospace, monospace' }, '.cm-content': { minHeight: '240px' } }),
      EditorView.contentAttributes.of({ 'aria-label': `${language.toUpperCase()} source editor` }),
      EditorView.updateListener.of(update => { if (update.docChanged) change.current(update.state.doc.toString()); }),
    ] });
    view.current = editor;
    return () => { editor.destroy(); view.current = null; };
  }, [language]);
  useEffect(() => { const editor = view.current; if (editor && editor.state.doc.toString() !== value) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } }); }, [value]);
  return <div ref={host} className="h-full min-h-0" />;
}
