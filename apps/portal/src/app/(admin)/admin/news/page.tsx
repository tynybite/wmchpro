"use client";

import { useState, useEffect, useRef } from "react";
import { clientApi } from "@/lib/api-client";
import {
  Plus, Pencil, Trash2, X, Loader2, ArrowLeft,
  Newspaper, Eye, Calendar, Tag,
} from "lucide-react";
import { Editor } from "@tinymce/tinymce-react";

interface NewsItem {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  imageUrl: string | null;
  tags: string[];
  isActive: boolean;
  publishedAt: string;
  createdAt: string;
}

type Mode = "list" | "create" | "edit" | "preview";

export default function NewsPage() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>("list");
  const [editingItem, setEditingItem] = useState<NewsItem | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewItem, setPreviewItem] = useState<NewsItem | null>(null);

  const editorRef = useRef<any>(null);

  const fetchNews = async () => {
    setLoading(true);
    const res = await clientApi.get<NewsItem[]>("/admin/news");
    if (res.success && res.data) setNews(res.data);
    setLoading(false);
  };

  useEffect(() => { fetchNews(); }, []);

  const resetForm = () => {
    setTitle("");
    setExcerpt("");
    setContent("");
    setImageUrl("");
    setTagsInput("");
    setError("");
    setEditingItem(null);
  };

  const openCreate = () => {
    resetForm();
    setMode("create");
  };

  const openEdit = (item: NewsItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setExcerpt(item.excerpt || "");
    setContent(item.content);
    setImageUrl(item.imageUrl || "");
    setTagsInput((item.tags || []).join(", "));
    setMode("edit");
  };

  const openPreview = (item: NewsItem) => {
    setPreviewItem(item);
    setMode("preview");
  };

  const handleSave = async () => {
    if (!title.trim()) { setError("Title is required"); return; }
    if (!content.trim()) { setError("Content is required"); return; }

    setSaving(true);
    setError("");

    const tags = tagsInput.split(",").map(t => t.trim()).filter(Boolean);
    const body = {
      title: title.trim(),
      excerpt: excerpt.trim() || undefined,
      content,
      imageUrl: imageUrl.trim() || undefined,
      tags,
    };

    let res;
    if (mode === "edit" && editingItem) {
      res = await clientApi.patch(`/admin/news/${editingItem.id}`, body);
    } else {
      res = await clientApi.post("/admin/news", body);
    }

    setSaving(false);

    if (res.success) {
      resetForm();
      setMode("list");
      fetchNews();
    } else {
      setError((res as any).error || "Failed to save");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this news article?")) return;
    const res = await clientApi.delete(`/admin/news/${id}`);
    if (res.success) fetchNews();
  };

  const handleToggleActive = async (item: NewsItem) => {
    await clientApi.patch(`/admin/news/${item.id}`, { isActive: !item.isActive });
    fetchNews();
  };

  const inputClass = "w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500 text-foreground";

  // ── Preview Mode ──
  if (mode === "preview" && previewItem) {
    return (
      <div>
        <button
          onClick={() => { setMode("list"); setPreviewItem(null); }}
          className="flex items-center gap-2 text-sm text-muted hover:text-foreground mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to News
        </button>

        <article className="max-w-3xl mx-auto">
          {previewItem.imageUrl && (
            <img src={previewItem.imageUrl} alt={previewItem.title} className="w-full rounded-2xl mb-6 shadow-sm max-h-80 object-cover" />
          )}
          <div className="flex flex-wrap gap-2 mb-4">
            {(previewItem.tags || []).map((tag, i) => (
              <span key={i} className="px-2.5 py-0.5 bg-primary-50 text-primary-700 text-xs font-medium rounded-full">{tag}</span>
            ))}
          </div>
          <h1 className="text-3xl font-display font-bold text-foreground mb-3">{previewItem.title}</h1>
          <p className="text-sm text-muted mb-6">
            Published {new Date(previewItem.publishedAt).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}
          </p>
          {previewItem.excerpt && (
            <p className="text-lg text-muted italic mb-6 border-l-4 border-primary-200 pl-4">{previewItem.excerpt}</p>
          )}
          <div className="prose prose-lg max-w-none text-foreground" dangerouslySetInnerHTML={{ __html: previewItem.content }} />
        </article>
      </div>
    );
  }

  // ── Create / Edit Mode ──
  if (mode === "create" || mode === "edit") {
    return (
      <div>
        <button
          onClick={() => { setMode("list"); resetForm(); }}
          className="flex items-center gap-2 text-sm text-muted hover:text-foreground mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to News
        </button>

        <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-border bg-surface-2/30">
            <h2 className="text-lg font-display font-bold text-foreground">
              {mode === "edit" ? `Edit — ${editingItem?.title}` : "Create News Article"}
            </h2>
          </div>

          <div className="p-6 space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
            )}

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="Article title..." />
            </div>

            {/* Excerpt */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Excerpt</label>
              <textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className={inputClass} rows={2} placeholder="Short summary for cards..." />
            </div>

            {/* Image URL */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Cover Image URL</label>
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className={inputClass} placeholder="https://..." />
              {imageUrl && (
                <img src={imageUrl} alt="Preview" className="mt-2 rounded-lg max-h-40 object-cover border border-border" />
              )}
            </div>

            {/* Tags */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Tags (comma-separated)</label>
              <input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} className={inputClass} placeholder="Health, Campus, Events" />
            </div>

            {/* TinyMCE Content */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Content *</label>
              <div className="rounded-xl overflow-hidden border border-border">
                <Editor
                  apiKey={process.env.NEXT_PUBLIC_TINYMCE_API_KEY || "no-api-key"}
                  onInit={(_evt, editor) => { editorRef.current = editor; }}
                  value={content}
                  onEditorChange={(newValue) => setContent(newValue)}
                  init={{
                    height: 500,
                    menubar: true,
                    plugins: [
                      "advlist", "autolink", "lists", "link", "image", "charmap", "preview",
                      "anchor", "searchreplace", "visualblocks", "code", "fullscreen",
                      "insertdatetime", "media", "table", "code", "help", "wordcount",
                    ],
                    toolbar:
                      "undo redo | blocks | " +
                      "bold italic forecolor | alignleft aligncenter " +
                      "alignright alignjustify | bullist numlist outdent indent | " +
                      "removeformat | image link | code | help",
                    content_style:
                      "body { font-family: Inter, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; }",
                  }}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => { setMode("list"); resetForm(); }}
                className="px-4 py-2.5 text-sm font-medium rounded-lg border border-border text-foreground hover:bg-surface-2 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Newspaper className="w-4 h-4" />}
                {saving ? "Publishing..." : mode === "edit" ? "Save Changes" : "Publish Article"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── List Mode ──
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-1">News</h1>
          <p className="text-muted text-sm">Create and manage news articles with rich formatting.</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Article
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted" />
        </div>
      ) : news.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted">
          <Newspaper className="w-12 h-12 mb-3" />
          <p className="text-lg font-medium">No articles yet</p>
          <p className="text-sm mt-1">Click &ldquo;New Article&rdquo; to publish your first news article.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {news.map((item) => (
            <div
              key={item.id}
              className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group"
            >
              <div className="flex items-start gap-4 p-4">
                {/* Thumbnail */}
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt="" className="w-24 h-16 rounded-lg object-cover shrink-0 border border-border" />
                ) : (
                  <div className="w-24 h-16 rounded-lg bg-surface-2 border border-border flex items-center justify-center shrink-0">
                    <Newspaper className="w-5 h-5 text-muted" />
                  </div>
                )}

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-foreground truncate">{item.title}</h3>
                    <span className={`shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      item.isActive ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-muted"
                    }`}>
                      {item.isActive ? "Active" : "Draft"}
                    </span>
                  </div>
                  {item.excerpt && (
                    <p className="text-sm text-muted truncate mb-1.5">{item.excerpt}</p>
                  )}
                  <div className="flex items-center gap-4 text-xs text-muted">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(item.publishedAt).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" })}
                    </span>
                    {item.tags?.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        {item.tags.slice(0, 3).join(", ")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openPreview(item)}
                    className="p-2 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer"
                    title="Preview"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEdit(item)}
                    className="p-2 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleToggleActive(item)}
                    className={`p-2 rounded-lg transition-colors cursor-pointer ${
                      item.isActive ? "text-muted hover:text-amber-600 hover:bg-amber-50" : "text-muted hover:text-emerald-600 hover:bg-emerald-50"
                    }`}
                    title={item.isActive ? "Unpublish" : "Publish"}
                  >
                    {item.isActive ? <X className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="p-2 rounded-lg text-muted hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
