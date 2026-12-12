import { useLayoutEffect, useMemo, useRef } from 'react';
import { basicSetup, EditorView } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';

const languages = { html, css, js: javascript };

interface SourceEditorProps {
  value: string;
  language: keyof typeof languages;
  readOnly: boolean;
  onChange: (value: string) => void;
}

export default function SourceEditor({ value, language, readOnly, onChange }: SourceEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const change = useRef(onChange);
  const source = useRef(value);

  useLayoutEffect(() => {
    change.current = onChange;
    source.current = value;
  }, [onChange, value]);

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

  return <div ref={host} className="cw-editor-host" />;
}
