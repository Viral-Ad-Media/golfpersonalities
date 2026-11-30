"use client";

import {
  Bold,
  Columns2,
  Image as ImageIcon,
  Images,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  MousePointerClick,
  Quote,
  Redo2,
  ShoppingBag,
  Strikethrough,
  Table,
  Undo2,
  Unlink,
  Video,
} from "lucide-react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { columnsHtml, embedHtml, esc, parseAffiliate, type AffiliateProduct } from "@/lib/blocks";
import { countWords, htmlToText } from "@/lib/seo/analyzer";
import { AffiliateDialog, ButtonsDialog, GalleryDialog } from "./BlockDialogs";
import { MediaPicker, type MediaItem } from "./MediaPicker";

export type EditorHandle = { getHtml: () => string };

/** Blocks that are edited through a dialog rather than typed into. */
const LOCKED = ".aff-box, .wp-gallery, .wp-embed, .wp-buttons";

function prepareForVisual(html: string) {
  const doc = new DOMParser().parseFromString(`<div id="root">${html}</div>`, "text/html");
  doc.querySelectorAll(LOCKED).forEach((el) => el.setAttribute("contenteditable", "false"));
  return doc.getElementById("root")!.innerHTML;
}

function cleanFromVisual(el: HTMLElement) {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[contenteditable]").forEach((n) => n.removeAttribute("contenteditable"));
  clone.querySelectorAll(".is-selected").forEach((n) => n.classList.remove("is-selected"));
  // Wrap stray text nodes at the top level in paragraphs, like wpautop.
  clone.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) {
      const p = document.createElement("p");
      p.textContent = n.textContent;
      clone.replaceChild(p, n);
    }
  });
  return clone.innerHTML
    .replace(/<div><br><\/div>/g, "")
    .replace(/<p><br><\/p>/g, "")
    .replace(/(<\/(p|h[1-6]|ul|ol|li|figure|blockquote|div|table)>)(?!\n)/g, "$1\n")
    .trim();
}

export const ClassicEditor = forwardRef<EditorHandle, { initialHtml: string; library: MediaItem[]; onChange: (html: string) => void; onLibraryAdd: (m: MediaItem) => void }>(
  function ClassicEditor({ initialHtml, library, onChange, onLibraryAdd }, ref) {
    const [mode, setMode] = useState<"visual" | "text">("visual");
    const [html, setHtml] = useState(initialHtml);
    const visual = useRef<HTMLDivElement>(null);
    const saved = useRef<Range | null>(null);
    const [dialog, setDialog] = useState<null | { kind: "media" | "gallery" | "buttons" } | { kind: "aff"; initial?: AffiliateProduct; target?: HTMLElement }>(null);

    const sync = useCallback(() => {
      if (mode === "visual" && visual.current) {
        const out = cleanFromVisual(visual.current);
        setHtml(out);
        onChange(out);
        return out;
      }
      return html;
    }, [mode, html, onChange]);

    useImperativeHandle(ref, () => ({ getHtml: () => (mode === "visual" && visual.current ? cleanFromVisual(visual.current) : html) }), [mode, html]);

    useEffect(() => {
      if (mode === "visual" && visual.current) visual.current.innerHTML = prepareForVisual(html);
      // only when switching modes
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    function remember() {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && visual.current?.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange();
    }
    function restore() {
      visual.current?.focus();
      const sel = window.getSelection();
      if (saved.current && sel) {
        sel.removeAllRanges();
        sel.addRange(saved.current);
      }
    }

    function exec(cmd: string, value?: string) {
      if (mode !== "visual") return;
      restore();
      document.execCommand(cmd, false, value);
      sync();
    }

    function insertHtml(snippet: string) {
      if (mode === "text") {
        const ta = document.getElementById("content-text") as HTMLTextAreaElement | null;
        const pos = ta?.selectionStart ?? html.length;
        const next = html.slice(0, pos) + snippet + html.slice(pos);
        setHtml(next);
        onChange(next);
        return;
      }
      restore();
      const ok = document.execCommand("insertHTML", false, prepareForVisual(snippet));
      if (!ok && visual.current) visual.current.insertAdjacentHTML("beforeend", prepareForVisual(snippet));
      sync();
    }

    function onVisualClick(e: React.MouseEvent) {
      const box = (e.target as HTMLElement).closest(".aff-box") as HTMLElement | null;
      if (box) {
        e.preventDefault();
        const data = parseAffiliate(box.getAttribute("data-aff"));
        setDialog({ kind: "aff", initial: data ?? undefined, target: box });
      }
    }

    function link() {
      remember();
      const url = window.prompt("Link URL (https://… or /internal-page)");
      if (!url) return;
      exec("createLink", url);
      // External links open in a new tab.
      if (/^https?:\/\//.test(url) && visual.current) {
        visual.current.querySelectorAll(`a[href="${CSS.escape(url)}"]`).forEach((a) => a.setAttribute("target", "_blank"));
        sync();
      }
    }

    function table() {
      const rows = Number(window.prompt("Rows", "3")) || 3;
      const cols = Number(window.prompt("Columns", "3")) || 3;
      const head = `<thead><tr>${Array.from({ length: cols }, (_, i) => `<th>Heading ${i + 1}</th>`).join("")}</tr></thead>`;
      const body = Array.from({ length: rows }, () => `<tr>${Array.from({ length: cols }, () => "<td>&nbsp;</td>").join("")}</tr>`).join("");
      insertHtml(`<table>${head}<tbody>${body}</tbody></table><p></p>`);
    }

    const words = countWords(htmlToText(html));
    const tb = (label: string, icon: React.ReactNode, fn: () => void) => (
      <button type="button" title={label} aria-label={label} onMouseDown={(e) => e.preventDefault()} onClick={fn}>
        {icon}
      </button>
    );

    return (
      <div className="wp-editor-wrap">
        <div className="wp-editor-tabs">
          <button
            type="button"
            className="button"
            onClick={() => {
              remember();
              setDialog({ kind: "media" });
            }}
          >
            <ImageIcon size={16} /> Add Media
          </button>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === "visual"} className={`wp-switch-editor ${mode === "visual" ? "active" : ""}`} onClick={() => setMode("visual")}>
              Visual
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "text"}
              className={`wp-switch-editor ${mode === "text" ? "active" : ""}`}
              onClick={() => {
                sync();
                setMode("text");
              }}
            >
              Text
            </button>
          </div>
        </div>
        <div className="wp-editor-toolbar" role="toolbar" aria-label="Formatting">
          <select
            aria-label="Paragraph format"
            defaultValue=""
            disabled={mode !== "visual"}
            onMouseDown={remember}
            onChange={(e) => {
              exec("formatBlock", e.target.value);
              e.target.value = "";
            }}
          >
            <option value="" disabled>
              Paragraph
            </option>
            <option value="p">Paragraph</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="h4">Heading 4</option>
            <option value="pre">Preformatted</option>
          </select>
          {tb("Bold", <Bold size={16} />, () => exec("bold"))}
          {tb("Italic", <Italic size={16} />, () => exec("italic"))}
          {tb("Strikethrough", <Strikethrough size={16} />, () => exec("strikeThrough"))}
          {tb("Bulleted list", <List size={16} />, () => exec("insertUnorderedList"))}
          {tb("Numbered list", <ListOrdered size={16} />, () => exec("insertOrderedList"))}
          {tb("Blockquote", <Quote size={16} />, () => exec("formatBlock", "blockquote"))}
          {tb("Insert/edit link", <LinkIcon size={16} />, link)}
          {tb("Remove link", <Unlink size={16} />, () => exec("unlink"))}
          {tb("Table", <Table size={16} />, () => {
            remember();
            table();
          })}
          <span style={{ width: 1, background: "#dcdcde", margin: "4px 4px" }} aria-hidden />
          {tb("Product box (affiliate)", <ShoppingBag size={16} />, () => {
            remember();
            setDialog({ kind: "aff" });
          })}
          {tb("Gallery", <Images size={16} />, () => {
            remember();
            setDialog({ kind: "gallery" });
          })}
          {tb("Columns", <Columns2 size={16} />, () => {
            remember();
            const n = Number(window.prompt("How many columns? (2-4)", "2")) || 2;
            insertHtml(columnsHtml(n));
          })}
          {tb("Buttons", <MousePointerClick size={16} />, () => {
            remember();
            setDialog({ kind: "buttons" });
          })}
          {tb("Embed YouTube or Vimeo", <Video size={16} />, () => {
            remember();
            const url = window.prompt("YouTube or Vimeo URL");
            if (!url) return;
            const h = embedHtml(url);
            if (h) insertHtml(h);
            else window.alert("That doesn't look like a YouTube or Vimeo link.");
          })}
          <span style={{ width: 1, background: "#dcdcde", margin: "4px 4px" }} aria-hidden />
          {tb("Undo", <Undo2 size={16} />, () => exec("undo"))}
          {tb("Redo", <Redo2 size={16} />, () => exec("redo"))}
        </div>
        <div className="wp-editor-area">
          {mode === "visual" ? (
            <div
              ref={visual}
              className="visual entry-content"
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Post content"
              onInput={sync}
              onBlur={() => {
                remember();
                sync();
              }}
              onKeyUp={remember}
              onMouseUp={remember}
              onClick={onVisualClick}
            />
          ) : (
            <textarea
              id="content-text"
              aria-label="Post content (HTML)"
              value={html}
              onChange={(e) => {
                setHtml(e.target.value);
                onChange(e.target.value);
              }}
            />
          )}
        </div>
        <div className="wp-editor-status">
          <span>Word count: {words}</span>
          <span>Tip: click a product box to edit it.</span>
        </div>

        {dialog?.kind === "media" && (
          <MediaPicker
            library={library}
            onUploaded={onLibraryAdd}
            onClose={() => setDialog(null)}
            onSelect={([m]) => {
              setDialog(null);
              insertHtml(`<figure><img src="${esc(m.url)}" alt="${esc(m.alt)}" /></figure><p></p>`);
            }}
          />
        )}
        {dialog?.kind === "aff" && (
          <AffiliateDialog
            initial={dialog.initial}
            library={library}
            onUploaded={onLibraryAdd}
            onClose={() => setDialog(null)}
            onInsert={(snippet) => {
              const target = dialog.target;
              setDialog(null);
              if (target && visual.current?.contains(target)) {
                const tmp = document.createElement("div");
                tmp.innerHTML = prepareForVisual(snippet);
                target.replaceWith(...Array.from(tmp.childNodes));
                sync();
              } else {
                insertHtml(snippet + "<p></p>");
              }
            }}
          />
        )}
        {dialog?.kind === "gallery" && (
          <GalleryDialog
            library={library}
            onUploaded={onLibraryAdd}
            onClose={() => setDialog(null)}
            onInsert={(snippet) => {
              setDialog(null);
              insertHtml(snippet + "<p></p>");
            }}
          />
        )}
        {dialog?.kind === "buttons" && (
          <ButtonsDialog
            onClose={() => setDialog(null)}
            onInsert={(snippet) => {
              setDialog(null);
              insertHtml(snippet);
            }}
          />
        )}
      </div>
    );
  },
);
