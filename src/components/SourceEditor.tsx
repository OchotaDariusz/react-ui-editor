import { useLayoutEffect, useMemo, useRef } from 'react';
import { basicSetup, EditorView } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';

const languages = { html, css, js: javascript, text: () => [] };

interface SourceEditorProps {
  value: string;
  language: keyof typeof languages;
  readOnly: boolean;
  onChange: (value: string) => void;
  onCursor?: (offset: number) => void;
  reveal?: { from: number; to: number; focus?: boolean };
}

export default function SourceEditor({ value, language, readOnly, onChange, onCursor, reveal }: SourceEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const change = useRef(onChange);
  const cursor = useRef(onCursor);
  const source = useRef(value);

  useLayoutEffect(() => {
    change.current = onChange;
    cursor.current = onCursor;
    source.current = value;
  }, [onChange, onCursor, value]);

  const extensions = useMemo(() => [
    basicSetup,
    languages[language](),
    EditorView.lineWrapping,
    EditorState.readOnly.of(readOnly),
    EditorView.editable.of(!readOnly),
    EditorView.contentAttributes.of({
      'aria-label': `${language.toUpperCase()} source editor`,
      'aria-readonly': String(readOnly),
    }),
    EditorView.updateListener.of(update => {
      if (update.docChanged) change.current(update.state.doc.toString());
      const userSelection = update.transactions.some(transaction =>
        transaction.isUserEvent('select') || transaction.docChanged
      );
      if (update.selectionSet && update.view.hasFocus && userSelection) {
        cursor.current?.(update.state.selection.main.head);
      }
    }),
  ], [language, readOnly]);

  useLayoutEffect(() => {
    const editor = new EditorView({ parent: host.current!, doc: source.current, extensions });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [extensions]);

  useLayoutEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.setState(EditorState.create({ doc: value, extensions }));
  }, [value, extensions]);

  useLayoutEffect(() => {
    const editor = view.current;
    if (!editor || !reveal || (editor.hasFocus && !reveal.focus)) return;
    const length = editor.state.doc.length;
    const from = Math.max(0, Math.min(length, reveal.from));
    const to = Math.max(from, Math.min(length, reveal.to));
    editor.dispatch({
      selection: { anchor: from, head: to },
      effects: EditorView.scrollIntoView(from, { y: 'center' }),
    });
    if (reveal.focus) editor.focus();
  }, [reveal, extensions]);

  return <div ref={host} className="cw-editor-host" />;
}
