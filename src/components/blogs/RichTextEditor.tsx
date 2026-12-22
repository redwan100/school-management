"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { TextStyle, Color, FontSize } from "@tiptap/extension-text-style";
import toast from "react-hot-toast";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  Pilcrow,
  List,
  ListOrdered,
  Quote,
  Code2,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Link2,
  Unlink,
  ImagePlus,
  Undo2,
  Redo2,
  Highlighter,
  Palette,
  RemoveFormatting,
  Globe,
  Check,
  X,
  Loader2,
  Sparkles,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: string;
}

const TEXT_COLORS = [
  { label: "Default", value: "" },
  { label: "Indigo Primary", value: "#4338ca" },
  { label: "Emerald", value: "#059669" },
  { label: "Sky Blue", value: "#0284c7" },
  { label: "Amber", value: "#d97706" },
  { label: "Rose", value: "#e11d48" },
  { label: "Violet", value: "#7c3aed" },
  { label: "Slate", value: "#475569" },
];

const HIGHLIGHT_COLORS = [
  { label: "None", value: "" },
  { label: "Soft Yellow", value: "#fef08a" },
  { label: "Mint", value: "#bbf7d0" },
  { label: "Sky", value: "#bae6fd" },
  { label: "Lavender", value: "#e9d5ff" },
  { label: "Blush", value: "#fecdd3" },
  { label: "Peach", value: "#fed7aa" },
];

const FONT_SIZES = [
  { label: "Small", value: "13px" },
  { label: "Normal", value: "15px" },
  { label: "Medium", value: "17px" },
  { label: "Large", value: "20px" },
  { label: "Display", value: "24px" },
];

interface ToolbarButtonProps {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}

function ToolbarButton({
  active,
  disabled,
  onClick,
  title,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "h-8 w-8 inline-flex items-center justify-center rounded-lg text-xs font-medium transition-all cursor-pointer shrink-0",
        active
          ? "bg-primary text-primary-foreground shadow-xs"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
        disabled && "opacity-40 pointer-events-none"
      )}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write your story, add formatted headings, colored highlights, photos, and useful links...",
  minHeight = "280px",
}: RichTextEditorProps) {
  const [, setTick] = useState(0);

  // Link popover states
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");

  // Image popover states
  const [imageOpen, setImageOpen] = useState(false);
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Color / Highlight / Size popovers
  const [colorOpen, setColorOpen] = useState(false);
  const [highlightOpen, setHighlightOpen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
        underline: false,
      }),
      Underline,
      TextStyle,
      Color,
      FontSize,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        HTMLAttributes: {
          class: "text-primary underline underline-offset-4 hover:opacity-80 cursor-pointer",
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
        HTMLAttributes: {
          class: "rounded-xl border border-border max-h-[420px] w-auto mx-auto my-3 shadow-xs",
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: "blog-prose outline-none px-4 py-3.5 focus:outline-none",
        style: `min-height: ${minHeight};`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
      setTick((t) => t + 1);
    },
    onSelectionUpdate: () => {
      setTick((t) => t + 1);
    },
  });

  // Sync external reset/edit load when `value` changes externally
  useEffect(() => {
    if (!editor) return;
    const currentHtml = editor.getHTML();
    if (value !== currentHtml && (value || "") !== currentHtml) {
      editor.commands.setContent(value || "", { emitUpdate: false });
      setTick((t) => t + 1);
    }
  }, [value, editor]);

  const stats = useMemo(() => {
    const text = editor ? editor.getText().trim() : "";
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const chars = text.length;
    const readMinutes = Math.max(1, Math.ceil(words / 180));
    return { words, chars, readMinutes };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor?.getHTML(), value]);

  if (!editor) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-xs text-muted-foreground flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        Initializing rich text studio...
      </div>
    );
  }

  const openLinkPopover = () => {
    const existingHref = editor.getAttributes("link").href || "";
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    setLinkUrl(existingHref);
    setLinkText(selectedText);
    setLinkOpen(true);
  };

  const applyLink = () => {
    const raw = linkUrl.trim();
    if (!raw) {
      editor.chain().focus().unsetLink().run();
      setLinkOpen(false);
      return;
    }

    const normalized =
      /^https?:\/\//i.test(raw) || raw.startsWith("/") || raw.startsWith("mailto:")
        ? raw
        : `https://${raw}`;

    const { from, to } = editor.state.selection;
    if (from === to) {
      const displayLabel = linkText.trim() || normalized;
      editor
        .chain()
        .focus()
        .insertContent(
          `<a href="${normalized}" target="_blank" rel="noopener noreferrer">${displayLabel}</a> `
        )
        .run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: normalized })
        .run();
    }

    setLinkUrl("");
    setLinkText("");
    setLinkOpen(false);
  };

  const handleUploadInlinePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (PNG, JPG, WebP, GIF).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image size exceeds 10MB limit.");
      return;
    }

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "blogs");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.success && data.url) {
        editor
          .chain()
          .focus()
          .setImage({
            src: data.url,
            alt: imageAlt.trim() || file.name,
          })
          .run();
        toast.success("Photo inserted into blog!");
        setImageAlt("");
        setImageUrl("");
        setImageOpen(false);
      } else {
        toast.error(data.message || "Failed to upload photo.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Image upload failed.");
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const insertImageByUrl = () => {
    const clean = imageUrl.trim();
    if (!clean) {
      toast.error("Enter an image URL first.");
      return;
    }
    editor
      .chain()
      .focus()
      .setImage({
        src: clean,
        alt: imageAlt.trim() || "Blog image",
      })
      .run();
    setImageUrl("");
    setImageAlt("");
    setImageOpen(false);
    toast.success("Photo inserted!");
  };

  const currentColor = editor.getAttributes("textStyle").color || "";
  const currentSize = editor.getAttributes("textStyle").fontSize || "";

  return (
    <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden flex flex-col">
      {/* Studio Toolbar */}
      <div className="border-b border-border bg-muted/35 p-2 flex flex-wrap items-center gap-1">
        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/70">
          <ToolbarButton
            title="Undo"
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Redo"
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>

        {/* Headings & Block Style */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/70">
          <ToolbarButton
            title="Normal Paragraph"
            active={editor.isActive("paragraph")}
            onClick={() => editor.chain().focus().setParagraph().run()}
          >
            <Pilcrow className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Heading 1"
            active={editor.isActive("heading", { level: 1 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          >
            <Heading1 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Heading 2"
            active={editor.isActive("heading", { level: 2 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Heading 3"
            active={editor.isActive("heading", { level: 3 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            <Heading3 className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>

        {/* Font Size Selector */}
        <div className="flex items-center pr-1.5 border-r border-border/70">
          <select
            aria-label="Font size"
            title="Text Size"
            value={currentSize}
            onChange={(e) => {
              const size = e.target.value;
              if (!size) {
                editor.chain().focus().unsetFontSize().run();
              } else {
                editor.chain().focus().setFontSize(size).run();
              }
            }}
            className="h-8 rounded-lg border border-border bg-background px-2 text-[11px] font-medium text-foreground outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="">Size: Auto</option>
            {FONT_SIZES.map((fs) => (
              <option key={fs.value} value={fs.value}>
                {fs.label} ({fs.value})
              </option>
            ))}
          </select>
        </div>

        {/* Inline Marks */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/70">
          <ToolbarButton
            title="Bold"
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Italic"
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Underline"
            active={editor.isActive("underline")}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Strikethrough"
            active={editor.isActive("strike")}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </ToolbarButton>

          {/* Text Color Picker */}
          <Popover open={colorOpen} onOpenChange={setColorOpen}>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  title="Text Color"
                  aria-label="Text Color"
                  className={cn(
                    "h-8 px-2 inline-flex items-center gap-1 rounded-lg text-xs font-medium transition-all cursor-pointer",
                    currentColor
                      ? "bg-primary/10 text-primary border border-primary/25"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-border"
                    style={{ backgroundColor: currentColor || "currentColor" }}
                  />
                </button>
              }
            />
            <PopoverContent className="w-56 p-3 space-y-2.5" align="start">
              <p className="text-[11px] font-semibold text-foreground">Text Color Style</p>
              <div className="grid grid-cols-4 gap-1.5">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={c.label}
                    onClick={() => {
                      if (!c.value) {
                        editor.chain().focus().unsetColor().run();
                      } else {
                        editor.chain().focus().setColor(c.value).run();
                      }
                      setColorOpen(false);
                    }}
                    className="h-7 rounded-md border border-border flex items-center justify-center text-[10px] font-semibold hover:scale-105 transition-transform cursor-pointer"
                    style={{
                      backgroundColor: c.value || "var(--background)",
                      color: c.value ? "#fff" : "var(--foreground)",
                    }}
                  >
                    {c.value ? "A" : "Reset"}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/70">
                <span className="text-[11px] text-muted-foreground">Custom:</span>
                <input
                  type="color"
                  value={currentColor || "#4338ca"}
                  onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
                  className="h-7 w-14 rounded border border-border cursor-pointer bg-transparent"
                />
              </div>
            </PopoverContent>
          </Popover>

          {/* Highlight Picker */}
          <Popover open={highlightOpen} onOpenChange={setHighlightOpen}>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  title="Text Highlight"
                  aria-label="Text Highlight"
                  className={cn(
                    "h-8 w-8 inline-flex items-center justify-center rounded-lg text-xs transition-all cursor-pointer",
                    editor.isActive("highlight")
                      ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Highlighter className="h-3.5 w-3.5" />
                </button>
              }
            />
            <PopoverContent className="w-52 p-3 space-y-2" align="start">
              <p className="text-[11px] font-semibold text-foreground">Highlight Marker</p>
              <div className="grid grid-cols-4 gap-1.5">
                {HIGHLIGHT_COLORS.map((h) => (
                  <button
                    key={h.label}
                    type="button"
                    title={h.label}
                    onClick={() => {
                      if (!h.value) {
                        editor.chain().focus().unsetHighlight().run();
                      } else {
                        editor.chain().focus().setHighlight({ color: h.value }).run();
                      }
                      setHighlightOpen(false);
                    }}
                    className="h-7 rounded-md border border-border text-[10px] font-medium hover:scale-105 transition-transform cursor-pointer text-slate-900"
                    style={{ backgroundColor: h.value || "var(--background)" }}
                  >
                    {h.value ? "" : <X className="h-3 w-3 mx-auto text-muted-foreground" />}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Alignment */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/70">
          <ToolbarButton
            title="Align Left"
            active={editor.isActive({ textAlign: "left" })}
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Align Center"
            active={editor.isActive({ textAlign: "center" })}
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Align Right"
            active={editor.isActive({ textAlign: "right" })}
            onClick={() => editor.chain().focus().setTextAlign("right").run()}
          >
            <AlignRight className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Justify"
            active={editor.isActive({ textAlign: "justify" })}
            onClick={() => editor.chain().focus().setTextAlign("justify").run()}
          >
            <AlignJustify className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>

        {/* Lists & Blocks */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/70">
          <ToolbarButton
            title="Bullet List"
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Numbered List"
            active={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Blockquote"
            active={editor.isActive("blockquote")}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Code Block"
            active={editor.isActive("codeBlock")}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <Code2 className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton
            title="Insert Divider Line"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>

        {/* Link & Image Attachments */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/70">
          <Popover open={linkOpen} onOpenChange={setLinkOpen}>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  title="Attach Link"
                  aria-label="Attach Link"
                  onClick={openLinkPopover}
                  className={cn(
                    "h-8 px-2 inline-flex items-center gap-1 rounded-lg text-xs font-medium transition-all cursor-pointer",
                    editor.isActive("link")
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline text-[11px]">Link</span>
                </button>
              }
            />
            <PopoverContent className="w-72 p-3.5 space-y-3" align="start">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">Insert / Edit Hyperlink</p>
                {editor.isActive("link") && (
                  <button
                    type="button"
                    onClick={() => {
                      editor.chain().focus().unsetLink().run();
                      setLinkOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-destructive hover:underline cursor-pointer"
                  >
                    <Unlink className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Destination URL *</Label>
                  <Input
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://example.com/resource"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Link Label (optional)</Label>
                  <Input
                    value={linkText}
                    onChange={(e) => setLinkText(e.target.value)}
                    placeholder="Read full study..."
                    className="h-8 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setLinkOpen(false)}
                  className="h-7 text-[11px] px-2.5 cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={applyLink}
                  className="h-7 text-[11px] px-3 gap-1 cursor-pointer"
                >
                  <Check className="h-3 w-3" />
                  Apply Link
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Popover open={imageOpen} onOpenChange={setImageOpen}>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  title="Attach Photo"
                  aria-label="Attach Photo"
                  className="h-8 px-2 inline-flex items-center gap-1 rounded-lg text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-all cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden sm:inline text-[11px] text-foreground">Photo</span>
                </button>
              }
            />
            <PopoverContent className="w-80 p-3.5 space-y-3" align="start">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">Insert Photo in Article</p>
                <div className="flex items-center rounded-lg bg-muted p-0.5 text-[10px] font-medium">
                  <button
                    type="button"
                    onClick={() => setImageMode("upload")}
                    className={cn(
                      "px-2 py-1 rounded-md cursor-pointer transition-colors",
                      imageMode === "upload" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground"
                    )}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageMode("url")}
                    className={cn(
                      "px-2 py-1 rounded-md cursor-pointer transition-colors",
                      imageMode === "url" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground"
                    )}
                  >
                    Image URL
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Caption / Alt Text (optional)</Label>
                <Input
                  value={imageAlt}
                  onChange={(e) => setImageAlt(e.target.value)}
                  placeholder="e.g. Annual Science Fair Project"
                  className="h-8 text-xs"
                />
              </div>

              {imageMode === "upload" ? (
                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadInlinePhoto}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-16 border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 text-xs flex flex-col gap-1 cursor-pointer"
                  >
                    {isUploadingImage ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        <span>Uploading photo...</span>
                      </>
                    ) : (
                      <>
                        <KubaiDuotoneUpload className="h-4 w-4 text-primary" />
                        <span className="font-medium text-foreground">Click to Upload Photo</span>
                        <span className="text-[10px] text-muted-foreground">PNG, JPG, WebP up to 10MB</span>
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Image URL *</Label>
                    <Input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="h-8 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={insertImageByUrl}
                    className="w-full h-8 text-xs gap-1.5 cursor-pointer"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Insert Photo from URL
                  </Button>
                </div>
              )}
            </PopoverContent>
          </Popover>
        </div>

        {/* Clear Formatting */}
        <ToolbarButton
          title="Clear Formatting"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </ToolbarButton>
      </div>

      {/* Editable Content Surface */}
      <div className="bg-background/80 flex-1 overflow-y-auto max-h-[420px]">
        <EditorContent editor={editor} />
      </div>

      {/* Editor Footer Stats */}
      <div className="border-t border-border bg-muted/25 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span>Rich Text Studio active &bull; Supports headings, colors, highlights, links &amp; photos</span>
        </div>
        <div className="flex items-center gap-3 font-medium">
          <span>{stats.words} words</span>
          <span>{stats.chars} chars</span>
          <span className="text-primary font-semibold">~{stats.readMinutes} min read</span>
        </div>
      </div>
    </div>
  );
}
