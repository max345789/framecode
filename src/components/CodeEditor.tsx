import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { basicSetup } from 'codemirror';
import { EditorState, Prec, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, hoverTooltip, keymap, type DecorationSet } from '@codemirror/view';
import { autocompletion, snippetCompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { CTX_MEMBERS, EASE_DOCS, ENV_FIELDS, SCENE_HELPERS, SCENE_SNIPPETS } from '../engine/registry';

export interface CodeEditorHandle {
  jumpTo: (line: number, column?: number) => void;
}

interface DiagnosticsPayload {
  errorLine?: number;
  warningLines: number[];
}

const setDiagnosticsEffect = StateEffect.define<DiagnosticsPayload>();

const errorLineDeco = Decoration.line({ class: 'cm-error-line' });
const warningLineDeco = Decoration.line({ class: 'cm-warning-line' });

const diagnosticsField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(deco, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setDiagnosticsEffect)) {
        const builder = new RangeSetBuilder<Decoration>();
        const { errorLine, warningLines } = effect.value;
        const lines: { line: number; deco: Decoration }[] = [];
        if (errorLine && errorLine >= 1 && errorLine <= tr.state.doc.lines) {
          lines.push({ line: errorLine, deco: errorLineDeco });
        }
        for (const wLine of warningLines) {
          if (wLine >= 1 && wLine <= tr.state.doc.lines && wLine !== errorLine) {
            lines.push({ line: wLine, deco: warningLineDeco });
          }
        }
        lines.sort((a, b) => a.line - b.line);
        const seen = new Set<number>();
        for (const item of lines) {
          if (seen.has(item.line)) continue;
          seen.add(item.line);
          const lineInfo = tr.state.doc.line(item.line);
          builder.add(lineInfo.from, lineInfo.from, item.deco);
        }
        return builder.finish();
      }
    }
    return deco.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

function framecodeCompletions(context: CompletionContext): CompletionResult | null {
  const memberMatch = context.matchBefore(/\b(ease|env|ctx)\.[A-Za-z0-9_]*$/);
  if (memberMatch) {
    const [ns, partial = ''] = memberMatch.text.split('.');
    const from = memberMatch.to - partial.length;
    if (ns === 'ease') {
      return {
        from,
        options: EASE_DOCS.map((item) => ({
          label: item.name,
          type: 'function',
          detail: 'ease.(t)',
          info: item.description,
          apply: `${item.name}(`,
        })),
      };
    }
    if (ns === 'env') {
      return {
        from,
        options: ENV_FIELDS.map((field) => ({
          label: field.name,
          type: 'property',
          detail: field.type,
          info: field.description,
        })),
      };
    }
    if (ns === 'ctx') {
      return {
        from,
        options: CTX_MEMBERS.map((member) =>
          member.snippet
            ? snippetCompletion(member.snippet, {
                label: member.name,
                type: member.kind === 'method' ? 'method' : 'property',
                detail: member.detail,
                info: member.description,
              })
            : {
                label: member.name,
                type: member.kind === 'method' ? 'method' : 'property',
                detail: member.detail,
                info: member.description,
              },
        ),
      };
    }
  }

  const word = context.matchBefore(/[A-Za-z_][A-Za-z0-9_-]*/);
  if (!word || (word.from === word.to && !context.explicit)) return null;

  const helperOptions: Completion[] = SCENE_HELPERS.map((helper) =>
    helper.snippet
      ? snippetCompletion(helper.snippet, {
          label: helper.name,
          type: 'function',
          detail: helper.signature,
          info: helper.description,
        })
      : {
          label: helper.name,
          type: 'constant',
          detail: helper.signature,
          info: helper.description,
        },
  );

  const namespaceOptions: Completion[] = [
    { label: 'ease', type: 'namespace', detail: 'easing functions', info: '21 easing curves (ease.outCubic, ease.outExpo, ...)' },
    { label: 'env', type: 'variable', detail: 'SceneEnv', info: 'Timeline & canvas metadata (duration, fps, frame, progress, aspect, width, height)' },
    { label: 'ctx', type: 'variable', detail: 'CanvasRenderingContext2D', info: '2D canvas rendering context' },
  ];

  const snippetOptions: Completion[] = SCENE_SNIPPETS.map((snip) =>
    snippetCompletion(snip.template, {
      label: snip.label,
      type: 'keyword',
      detail: snip.detail,
      info: snip.description,
      boost: 2,
    }),
  );

  return {
    from: word.from,
    options: [...snippetOptions, ...helperOptions, ...namespaceOptions],
  };
}

function lookupHoverDoc(text: string): { title: string; body: string } | null {
  if (text.startsWith('ease.')) {
    const name = text.slice(5);
    const found = EASE_DOCS.find((e) => e.name === name);
    if (found) return { title: `ease.${found.name}(t)`, body: found.description };
  }
  if (text.startsWith('env.')) {
    const name = text.slice(4);
    const found = ENV_FIELDS.find((f) => f.name === name);
    if (found) return { title: `${found.key}: ${found.type}`, body: found.description };
  }
  if (text.startsWith('ctx.')) {
    const name = text.slice(4);
    const found = CTX_MEMBERS.find((m) => m.name === name);
    if (found) return { title: `ctx.${found.detail}`, body: found.description };
  }
  const helper = SCENE_HELPERS.find((h) => h.name === text);
  if (helper) return { title: helper.signature, body: helper.description };
  return null;
}

const framecodeHover = hoverTooltip((view, pos) => {
  const line = view.state.doc.lineAt(pos);
  const rel = pos - line.from;
  const lineText = line.text;
  let start = rel;
  let end = rel;
  while (start > 0 && /[A-Za-z0-9_.]/.test(lineText[start - 1])) start--;
  while (end < lineText.length && /[A-Za-z0-9_]/.test(lineText[end])) end++;
  if (start === end) return null;
  const token = lineText.slice(start, end);
  const doc = lookupHoverDoc(token);
  if (!doc) return null;
  return {
    pos: line.from + start,
    end: line.from + end,
    above: true,
    create() {
      const dom = document.createElement('div');
      dom.className = 'cm-hover-doc';
      const titleEl = document.createElement('div');
      titleEl.className = 'cm-hover-title';
      titleEl.textContent = doc.title;
      const bodyEl = document.createElement('div');
      bodyEl.className = 'cm-hover-body';
      bodyEl.textContent = doc.body;
      dom.append(titleEl, bodyEl);
      return { dom };
    },
  };
});

const highlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword], color: '#FF8B5E' },
  { tag: [t.string, t.special(t.string), t.regexp], color: '#CFE58C' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#F6C76B' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#5C6672', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: '#7FD4FF' },
  { tag: [t.propertyName, t.attributeName], color: '#BFCBDB' },
  { tag: [t.className, t.typeName, t.namespace], color: '#F6B26B' },
  { tag: [t.definition(t.variableName), t.variableName], color: '#EAE5DC' },
  { tag: [t.operator, t.operatorKeyword], color: '#A7B1BD' },
  { tag: [t.punctuation, t.separator, t.bracket], color: '#8B95A2' },
  { tag: [t.meta, t.processingInstruction, t.annotation], color: '#A894FF' },
  { tag: t.invalid, color: '#FF6B6B' },
]);

const editorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: 'transparent',
      color: '#EAE5DC',
      fontSize: '12.5px',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': {
      fontFamily: '"JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace',
      lineHeight: '1.74',
      overflow: 'auto',
      padding: '12px 0 26px',
      fontFeatureSettings: '"liga" 0',
    },
    '.cm-content': {
      caretColor: '#FF7A45',
      padding: '0 8px 0 2px',
    },
    '.cm-line': { padding: '0 12px 0 8px' },
    '.cm-line.cm-error-line': {
      backgroundColor: 'rgba(255, 92, 92, 0.14)',
      boxShadow: 'inset 2px 0 0 #FF5C5C',
    },
    '.cm-line.cm-warning-line': {
      backgroundColor: 'rgba(246, 199, 107, 0.1)',
      boxShadow: 'inset 2px 0 0 #F6C76B',
    },
    '.cm-gutters': {
      backgroundColor: 'transparent',
      color: '#474E58',
      border: 'none',
      paddingLeft: '12px',
      paddingRight: '0',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 9px 0 6px',
      minWidth: '30px',
      fontSize: '11.5px',
      fontVariantNumeric: 'tabular-nums',
    },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#B7B1A7' },
    '.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.032)' },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(255, 110, 64, 0.24) !important',
    },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#FF7A45', borderLeftWidth: '2px' },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
      backgroundColor: 'rgba(255, 122, 69, 0.16)',
      outline: '1px solid rgba(255, 122, 69, 0.32)',
      color: 'inherit',
    },
    '.cm-foldGutter .cm-gutterElement': { color: '#4A525D', padding: '0 2px' },
    '.cm-foldPlaceholder': { backgroundColor: '#20242A', border: '1px solid rgba(255,255,255,.08)', color: '#9AA3AF', borderRadius: '5px', padding: '0 6px' },
    '.cm-tooltip': {
      backgroundColor: '#191C21',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      borderRadius: '10px',
      color: '#EAE5DC',
      overflow: 'hidden',
      boxShadow: '0 16px 40px rgba(0,0,0,.45)',
    },
    '.cm-tooltip-autocomplete > ul': { fontFamily: '"JetBrains Mono Variable", monospace', fontSize: '12px', maxHeight: '220px' },
    '.cm-tooltip-autocomplete > ul > li': { padding: '4px 10px' },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'rgba(255, 122, 69, 0.2)', color: '#FFFFFF' },
    '.cm-completionIcon': { opacity: '0.6', paddingRight: '6px' },
    '.cm-hover-doc': { padding: '8px 11px', maxWidth: '320px', fontFamily: '"Inter Variable", sans-serif' },
    '.cm-hover-title': { fontFamily: '"JetBrains Mono Variable", monospace', fontSize: '11.5px', color: '#7FD4FF', marginBottom: '3px' },
    '.cm-hover-body': { fontSize: '12px', color: '#C6C1B8', lineHeight: '1.45' },
    '.cm-panels': { backgroundColor: '#14171B', color: '#EAE5DC', borderColor: 'rgba(255,255,255,0.08)' },
    '.cm-panels.cm-panels-top': { borderBottom: '1px solid rgba(255,255,255,0.08)' },
    '.cm-textfield': { backgroundColor: '#0F1114', border: '1px solid rgba(255,255,255,0.1)', color: '#EAE5DC', borderRadius: '6px' },
    '.cm-button': { backgroundImage: 'none', backgroundColor: '#1C2026', border: '1px solid rgba(255,255,255,0.1)', color: '#EAE5DC', borderRadius: '6px' },
    '.cm-searchMatch': { backgroundColor: 'rgba(246, 199, 107, 0.22)', outline: '1px solid rgba(246, 199, 107, 0.4)' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'rgba(255, 122, 69, 0.35)' },
    '.cm-scroller::-webkit-scrollbar': { width: '11px', height: '11px' },
    '.cm-scroller::-webkit-scrollbar-track': { background: 'transparent' },
    '.cm-scroller::-webkit-scrollbar-thumb': {
      backgroundColor: 'rgba(255,255,255,0.12)',
      borderRadius: '10px',
      border: '3px solid transparent',
      backgroundClip: 'content-box',
    },
    '.cm-scroller::-webkit-scrollbar-thumb:hover': { backgroundColor: 'rgba(255,255,255,0.22)', backgroundClip: 'content-box' },
  },
  { dark: true },
);

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  onCursor?: (line: number, col: number) => void;
  onRun: () => void;
  errorLine?: number;
  warningLines?: number[];
}

const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { value, onChange, onCursor, onRun, errorLine, warningLines = [] },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const callbacks = useRef({ onChange, onCursor, onRun });
  callbacks.current = { onChange, onCursor, onRun };
  const syncing = useRef(false);

  useImperativeHandle(ref, () => ({
    jumpTo(lineNumber: number, column = 1) {
      const view = viewRef.current;
      if (!view) return;
      const clampedLine = Math.max(1, Math.min(view.state.doc.lines, lineNumber));
      const lineInfo = view.state.doc.line(clampedLine);
      const colOffset = Math.max(0, Math.min(lineInfo.length, column - 1));
      const anchor = lineInfo.from + colOffset;
      view.dispatch({
        selection: { anchor },
        effects: EditorView.scrollIntoView(anchor, { y: 'center' }),
      });
      view.focus();
    },
  }));

  useEffect(() => {
    if (!hostRef.current) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        javascript(),
        autocompletion({ override: [framecodeCompletions] }),
        framecodeHover,
        diagnosticsField,
        syntaxHighlighting(highlightStyle),
        editorTheme,
        EditorView.lineWrapping,
        // Highest precedence so Mod-Enter runs the scene instead of the default
        // keymap's insertBlankLine binding.
        Prec.highest(
          keymap.of([
            {
              key: 'Mod-Enter',
              run: () => {
                callbacks.current.onRun();
                return true;
              },
            },
            indentWithTab,
          ]),
        ),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !syncing.current) {
            callbacks.current.onChange(update.state.doc.toString());
          }
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            callbacks.current.onCursor?.(line.number, head - line.from + 1);
          }
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;

    const line = state.doc.lineAt(0);
    callbacks.current.onCursor?.(line.number, 1);

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The editor is created once; value updates are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value === current) return;
    syncing.current = true;
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      selection: { anchor: 0 },
      scrollIntoView: true,
    });
    syncing.current = false;
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setDiagnosticsEffect.of({ errorLine, warningLines }),
    });
  }, [errorLine, warningLines]);

  return <div className="code-editor" ref={hostRef} />;
});

export default CodeEditor;
