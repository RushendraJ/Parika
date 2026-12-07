import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Film, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, assetUrl } from "@/lib/api";
import { useProducts } from "@/lib/shop";
import type { Reel, ReelSection } from "@/types";

export function AdminReelsPanel() {
  const qc = useQueryClient();
  const { data: products = [] } = useProducts();
  const { data: reels = [], isLoading } = useQuery({
    queryKey: ["admin-reels"],
    queryFn: () => api<Reel[]>("/reels/admin"),
  });

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [section, setSection] = useState<ReelSection>("all");
  const [productId, setProductId] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [busy, setBusy] = useState(false);

  function invalidateReels() {
    qc.invalidateQueries({ queryKey: ["admin-reels"] });
    qc.invalidateQueries({ queryKey: ["reels"] });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) { toast.error("Enter a reel title"); return; }
    if (!videoFile && !videoUrl.trim()) {
      toast.error("Upload a video file (MP4/WebM/MOV) or enter a video URL");
      return;
    }

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("caption", caption.trim());
      fd.append("section", section);
      if (productId) fd.append("productId", productId);
      if (videoFile) fd.append("video", videoFile);
      else fd.append("videoUrl", videoUrl.trim());
      if (thumbFile) fd.append("thumbnail", thumbFile);

      await api("/reels", { method: "POST", form: fd });
      toast.success("Video reel uploaded!");
      setTitle("");
      setCaption("");
      setSection("all");
      setProductId("");
      setVideoFile(null);
      setThumbFile(null);
      setVideoUrl("");
      invalidateReels();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload reel");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(reel: Reel) {
    try {
      await api(`/reels/${reel.id}`, { method: "PATCH", body: { isActive: !reel.isActive } });
      invalidateReels();
      toast.success(reel.isActive ? "Reel hidden from storefront" : "Reel is now live");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update reel");
    }
  }

  async function updateLinkedProduct(reelId: string, nextProductId: string) {
    try {
      await api(`/reels/${reelId}`, {
        method: "PATCH",
        body: { productId: nextProductId || null },
      });
      invalidateReels();
      toast.success("Featured product updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update reel");
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this video reel?")) return;
    try {
      await api(`/reels/${id}`, { method: "DELETE" });
      invalidateReels();
      toast.success("Reel deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete reel");
    }
  }

  const selectCls = "mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

  return (
    <div id="reels" className="space-y-6">
      <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-gold/50 bg-card p-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Film className="size-5 text-gold" /> Upload Shop by Reels Video
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Upload vertical (9:16) or product showcase videos (MP4, WebM, MOV up to 100 MB) and optionally tag a product.
          </p>
        </div>

        <div>
          <Label htmlFor="reel-title">Reel Title</Label>
          <Input
            id="reel-title"
            className="mt-1.5"
            placeholder="e.g. Royal Kundan Bridal Drape"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="reel-section">Collection Section</Label>
          <select
            id="reel-section"
            className={selectCls}
            value={section}
            onChange={(e) => setSection(e.target.value as ReelSection)}
          >
            <option value="all">All Collections</option>
            <option value="jewellery">Jewellery</option>
            <option value="ethnic-wear">Ethnic Wear</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="reel-product">Tag Featured Product (Optional)</Label>
          <select
            id="reel-product"
            className={selectCls}
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            <option value="">— No product tagged —</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.category} · ₹{p.price})
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="reel-video">Upload Video File (MP4 / WebM / MOV)</Label>
          <Input
            id="reel-video"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
            className="mt-1.5"
            onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
          />
          {videoFile && (
            <p className="mt-1 text-xs text-muted-foreground">
              Selected: {videoFile.name} ({(videoFile.size / (1024 * 1024)).toFixed(1)} MB)
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="reel-thumb">Cover Image (Optional)</Label>
          <Input
            id="reel-thumb"
            type="file"
            accept="image/*"
            className="mt-1.5"
            onChange={(e) => setThumbFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="reel-url">Or Paste Direct Video URL (if not uploading a file)</Label>
          <Input
            id="reel-url"
            className="mt-1.5"
            placeholder="https://.../video.mp4"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            disabled={!!videoFile}
          />
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="reel-caption">Caption (Optional)</Label>
          <Textarea
            id="reel-caption"
            className="mt-1.5"
            rows={2}
            placeholder="Short styling note or outfit details..."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>

        <Button type="submit" variant="royal" disabled={busy} className="rounded-full sm:col-span-2">
          {busy ? <Loader2 className="animate-spin" /> : <Upload className="size-4" />} Upload Video Reel
        </Button>
      </form>

      <div className="rounded-2xl border border-border bg-card p-6">
        <h3 className="font-display text-2xl font-semibold">Uploaded Reels ({reels.length})</h3>
        {isLoading ? (
          <p className="mt-4 text-sm text-muted-foreground">Loading reels...</p>
        ) : reels.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No reels uploaded yet. Use the form above to add videos to your storefront&apos;s Shop by Reels section.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reels.map((r) => (
              <div key={r.id} className="flex flex-col overflow-hidden rounded-xl border border-border bg-background">
                <div className="relative aspect-[9/14] bg-black">
                  <video
                    src={assetUrl(r.videoUrl)}
                    poster={r.thumbnailUrl ? assetUrl(r.thumbnailUrl) : undefined}
                    controls
                    playsInline
                    preload="metadata"
                    className="size-full object-cover"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-white">
                    {r.isActive ? "Live" : "Hidden"} · {r.section}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3 text-sm">
                  <p className="font-medium text-foreground">{r.title}</p>
                  {r.caption && <p className="line-clamp-2 text-xs text-muted-foreground">{r.caption}</p>}
                  <div>
                    <Label className="text-[11px] text-muted-foreground">Tagged product</Label>
                    <select
                      className="mt-1 h-8 w-full rounded-md border border-input bg-card px-2 text-xs"
                      value={r.product?.id ?? ""}
                      onChange={(e) => updateLinkedProduct(r.id, e.target.value)}
                    >
                      <option value="">No product</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => toggleActive(r)}>
                      {r.isActive ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      {r.isActive ? "Hide" : "Publish"}
                    </Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Delete reel" onClick={() => remove(r.id)}>
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
