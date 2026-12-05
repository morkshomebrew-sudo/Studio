import { markdown } from "@codemirror/lang-markdown";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { Decoration, type DecorationSet } from "@codemirror/view";
import { EditorState, StateEffect, StateField } from "@codemirror/state";
import { EditorView, keymap, placeholder as cmPlaceholder } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";
import type { Section } from "../api";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  sections?: Section[];
  voiceColor?: (voiceId: string | null) => string;
  onSelectionChange?: (range: { from: number; to: number } | null) => void;
}

const theme = EditorView.theme({
  "&": { color: "var(--text)", backgroundColor: "transparent", height: "100%", fontSize: "16px" },
  ".cm-content": {
    fontFamily: '"Public Sans", sans-serif',
    lineHeight: "1.75",
    padding: "28px 8px",
    caretColor: "var(--accent)",
    maxWidth: "720px",
    margin: "0 auto",
  },
  ".cm-scroller": { overflow: "auto" },
  "&.cm-focused": { outline: "none" },
  ".cm-gutters": { display: "none" },
  ".cm-line": { padding: "0 4px" },
  "&.cm-editor.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
    backgroundColor: "rgba(201, 161, 93, 0.22) !important",
  },
  ".cm-placeholder": { color: "var(--text-faint)" },
  ".ei-section-mark": { borderRadius: "3px", boxShadow: "0 0 0 1px rgba(255,255,255,0.05) inset" },
});

// A dedicated StateField (not a derived ViewPlugin) so we can push fresh
// decorations in from React via dispatch whenever the `sections` prop
// changes, independent of document edits (doc §15/§31 — inline voice
// identifiers over the manuscript text).
const setSectionsEffect = StateEffect.define<DecorationSet>();
const sectionDecorations = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    let deco = value.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setSectionsEffect)) deco = effect.value;
    }
    return deco;
  },
  provide: (field) => EditorView.decorations.from(field),
});

function buildDecorations(sections: Section[], voiceColor: (id: string | null) => string, docLength: number) {
  const marks = sections
    .filter((s) => s.startOffset >= 0 && s.endOffset <= docLength && s.startOffset < s.endOffset)
    .sort((a, b) => a.startOffset - b.startOffset)
    .map((s) => {
      const color = voiceColor(s.voiceId);
      return Decoration.mark({
        class: "ei-section-mark",
        attributes: { style: `background-color: ${color}` },
      }).range(s.startOffset, s.endOffset);
    });
  return Decoration.set(marks, true);
}

export default function MarkdownEditor({ value, onChange, placeholder, sections, voiceColor, onSelectionChange }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onSelectionChangeRef = useRef(onSelectionChange);
  onSelectionChangeRef.current = onSelectionChange;

  useEffect(() => {
    if (!hostRef.current) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdown(),
        theme,
        sectionDecorations,
        cmPlaceholder(placeholder ?? "Begin writing…"),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          if (update.selectionSet && onSelectionChangeRef.current) {
            const sel = update.state.selection.main;
            onSelectionChangeRef.current(sel.empty ? null : { from: sel.from, to: sel.to });
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    return () => view.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostRef]);

  // External content swap (e.g. switching chapters).
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Push fresh voice-assignment highlights whenever sections/colors change.
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !sections || !voiceColor) return;
    const decorations = buildDecorations(sections, voiceColor, view.state.doc.length);
    view.dispatch({ effects: setSectionsEffect.of(decorations) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, voiceColor, value]);

  return <div ref={hostRef} className="cm-host" />;
}
