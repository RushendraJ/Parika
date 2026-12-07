import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  Plus,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import heroEthnic from "@/assets/hero-ethnic.jpg";
import jewelleryPhoto from "@/assets/parika-peacock-ear-chain.jpg";
import sareesPhoto from "@/assets/categories/sarees.jpg";
import bridalPhoto from "@/assets/categories/bridal-sets.jpg";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { assetUrl } from "@/lib/api";
import { discountPercent, formatINR } from "@/lib/pricing";
import { productImage, useReels, useShopActions, type Reel } from "@/lib/shop";
import { cn } from "@/lib/utils";

const COMING_SOON_FRAMES = [
  {
    title: "Bridal Kundan & Polki Showcase",
    tag: "Jewellery",
    to: "/jewellery",
    image: jewelleryPhoto,
  },
  {
    title: "Festive Sarees & Suit Draping",
    tag: "Ethnic Wear",
    to: "/ethnic-wear",
    image: sareesPhoto,
  },
  {
    title: "Royal Bridal Trousseau Looks",
    tag: "Bridal Sets",
    to: "/jewellery",
    image: bridalPhoto,
  },
  {
    title: "Celebration Lehengas in Motion",
    tag: "Ethnic Wear",
    to: "/ethnic-wear",
    image: heroEthnic,
  },
];

function ReelCard({ reel, onOpen }: { reel: Reel; onOpen: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const { addToCart } = useShopActions();
  const product = reel.product;
  const off = product ? discountPercent(product.price, product.mrp) : 0;
  const available = product ? product.inStock && (product.stock ?? 1) > 0 : false;

  function toggleMute(e: React.MouseEvent) {
    e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }

  function togglePlay(e: React.MouseEvent) {
    e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  }

  return (
    <article
      onClick={onOpen}
      className="group relative aspect-[9/16] w-[240px] shrink-0 cursor-pointer snap-start overflow-hidden rounded-2xl border border-gold/50 bg-maroon-deep shadow-card transition-transform duration-300 hover:-translate-y-1 sm:w-[265px]"
    >
      <video
        ref={videoRef}
        src={assetUrl(reel.videoUrl)}
        poster={reel.thumbnailUrl ? assetUrl(reel.thumbnailUrl) : undefined}
        muted={muted}
        autoPlay
        loop
        playsInline
        preload="metadata"
        className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
      />

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35" />

      {/* Top controls */}
      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
        <span className="rounded-full border border-gold/50 bg-black/55 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-widest text-gold-soft backdrop-blur-sm">
          {reel.section === "all" ? "Featured" : reel.section === "jewellery" ? "Jewellery" : "Ethnic Wear"}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={playing ? "Pause reel" : "Play reel"}
            onClick={togglePlay}
            className="flex size-8 items-center justify-center rounded-full bg-black/55 text-ivory backdrop-blur-sm transition-colors hover:bg-black/80"
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
          <button
            type="button"
            aria-label={muted ? "Unmute reel" : "Mute reel"}
            onClick={toggleMute}
            className="flex size-8 items-center justify-center rounded-full bg-black/55 text-ivory backdrop-blur-sm transition-colors hover:bg-black/80"
          >
            {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* Bottom title + linked product */}
      <div className="absolute inset-x-0 bottom-0 p-3.5 text-ivory">
        <h3 className="line-clamp-1 font-display text-lg font-semibold leading-snug">{reel.title}</h3>
        {reel.caption && <p className="mt-0.5 line-clamp-2 text-xs text-ivory/80">{reel.caption}</p>}

        {product && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-3 flex items-center gap-2.5 rounded-xl border border-gold/40 bg-black/65 p-2 backdrop-blur-md"
          >
            <img
              src={productImage(product)}
              alt={product.name}
              className="size-11 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-ivory">{product.name}</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-semibold text-gold-soft">{formatINR(product.price)}</span>
                {off > 0 && (
                  <span className="text-[10px] text-ivory/60 line-through">{formatINR(product.mrp!)}</span>
                )}
              </div>
            </div>
            <Button
              type="button"
              size="icon"
              variant="gold"
              aria-label="Add featured product to cart"
              disabled={!available || addToCart.isPending}
              onClick={() => addToCart.mutate(product.id)}
              className="size-8 shrink-0 rounded-full"
            >
              <ShoppingBag className="size-3.5" />
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

function ReelLightbox({
  reels,
  index,
  onClose,
  onSelect,
}: {
  reels: Reel[];
  index: number;
  onClose: () => void;
  onSelect: (idx: number) => void;
}) {
  const reel = reels[index];
  const { addToCart } = useShopActions();
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < reels.length - 1) onSelect(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onSelect(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, reels.length, onClose, onSelect]);

  if (!reel) return null;
  const product = reel.product;
  const off = product ? discountPercent(product.price, product.mrp) : 0;
  const available = product ? product.inStock && (product.stock ?? 1) > 0 : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-gold/40 bg-card shadow-2xl md:grid md:grid-cols-[minmax(0,380px)_1fr]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Close reel viewer"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 flex size-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
        >
          <X className="size-4" />
        </button>

        <div className="relative aspect-[9/16] max-h-[60vh] w-full bg-black md:max-h-[92vh]">
          <video
            key={reel.id}
            src={assetUrl(reel.videoUrl)}
            poster={reel.thumbnailUrl ? assetUrl(reel.thumbnailUrl) : undefined}
            controls
            autoPlay
            loop
            playsInline
            muted={muted}
            className="size-full object-contain"
          />
          <button
            type="button"
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={() => setMuted((m) => !m)}
            className="absolute left-3 top-3 flex size-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          {index > 0 && (
            <button
              type="button"
              aria-label="Previous reel"
              onClick={() => onSelect(index - 1)}
              className="absolute left-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <ChevronLeft className="size-5" />
            </button>
          )}
          {index < reels.length - 1 && (
            <button
              type="button"
              aria-label="Next reel"
              onClick={() => onSelect(index + 1)}
              className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <ChevronRight className="size-5" />
            </button>
          )}
        </div>

        <div className="flex flex-col justify-between p-6 sm:p-8">
          <div>
            <span className="eyebrow text-gold">
              {reel.section === "all" ? "Shop by Reels" : reel.section === "jewellery" ? "Jewellery Reel" : "Ethnic Wear Reel"}
            </span>
            <h3 className="mt-2 font-display text-3xl font-semibold text-primary">{reel.title}</h3>
            {reel.caption && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{reel.caption}</p>}

            {product ? (
              <div className="mt-6 rounded-2xl border border-gold/40 bg-background p-4">
                <p className="eyebrow text-[0.65rem] text-gold">Featured in this reel</p>
                <div className="mt-3 flex items-center gap-4">
                  <img
                    src={productImage(product)}
                    alt={product.name}
                    className="size-20 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">{product.category}</p>
                    <h4 className="font-display text-xl font-semibold text-foreground">{product.name}</h4>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-lg font-semibold text-primary">{formatINR(product.price)}</span>
                      {off > 0 && (
                        <>
                          <span className="text-sm text-muted-foreground line-through">
                            {formatINR(product.mrp!)}
                          </span>
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            {off}% off
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="royal"
                  className="mt-4 w-full rounded-full"
                  disabled={!available || addToCart.isPending}
                  onClick={() => addToCart.mutate(product.id)}
                >
                  <ShoppingBag className="size-4" /> {available ? "Add to cart" : "Out of stock"}
                </Button>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-border bg-background/70 p-4 text-sm text-muted-foreground">
                Explore matching pieces in our{" "}
                <Link
                  to={reel.section === "ethnic-wear" ? "/ethnic-wear" : "/jewellery"}
                  onClick={onClose}
                  className="font-medium text-primary underline underline-offset-4"
                >
                  {reel.section === "ethnic-wear" ? "Ethnic Wear" : "Jewellery"}
                </Link>{" "}
                collection.
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
            <span>
              Reel {index + 1} of {reels.length}
            </span>
            <Link
              to={reel.section === "ethnic-wear" ? "/ethnic-wear" : "/jewellery"}
              onClick={onClose}
              className="font-medium text-primary hover:underline"
            >
              Browse full collection →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VideoReelsSection() {
  const { isAdmin } = useAuth();
  const { data: reels = [], isLoading } = useReels();
  const [filter, setFilter] = useState<"all" | "jewellery" | "ethnic-wear">("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const railRef = useRef<HTMLDivElement>(null);

  const visibleReels = reels.filter((r) => filter === "all" || r.section === "all" || r.section === filter);

  function scrollRail(dir: -1 | 1) {
    railRef.current?.scrollBy({ left: dir * 300, behavior: "smooth" });
  }

  return (
    <section id="reels" className="border-y border-gold/30 bg-card/70 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-script text-3xl text-gold">Watch & Shop</p>
          <h2 className="mt-1 font-display text-4xl font-semibold text-primary sm:text-5xl">
            Shop by Reels
          </h2>
          <div className="ornament mx-auto mt-5 max-w-xs">
            <span>✦</span>
          </div>
          <p className="mt-4 text-sm text-muted-foreground sm:text-base">
            See the drape, sparkle, and craftsmanship in motion before you make it yours.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "All Reels"],
                ["jewellery", "Jewellery"],
                ["ethnic-wear", "Ethnic Wear"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors",
                  filter === key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-gold/50 bg-background hover:border-primary",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button asChild size="sm" variant="outline" className="rounded-full border-gold/60">
                <Link to="/admin#reels">
                  <Plus className="size-3.5" /> Upload Reels
                </Link>
              </Button>
            )}
            {visibleReels.length > 0 && (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Scroll reels left"
                  onClick={() => scrollRail(-1)}
                  className="size-9 rounded-full border-gold/50"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Scroll reels right"
                  onClick={() => scrollRail(1)}
                  className="size-9 rounded-full border-gold/50"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="mt-8 flex gap-4 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[9/16] w-[250px] shrink-0 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : visibleReels.length > 0 ? (
          <div
            ref={railRef}
            className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]"
          >
            {visibleReels.map((reel, idx) => (
              <ReelCard key={reel.id} reel={reel} onOpen={() => setActiveIndex(idx)} />
            ))}
          </div>
        ) : (
          <div className="mt-8">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {COMING_SOON_FRAMES.map((frame) => (
                <Link
                  key={frame.title}
                  to={frame.to}
                  className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-gold/40 bg-maroon-deep shadow-card"
                >
                  <img
                    src={frame.image}
                    alt={frame.title}
                    loading="lazy"
                    className="size-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="flex size-12 items-center justify-center rounded-full border border-gold-soft/70 bg-black/50 text-gold-soft backdrop-blur-sm transition-transform group-hover:scale-110">
                      <Film className="size-5" />
                    </span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4 text-ivory">
                    <span className="rounded-full border border-gold/40 bg-black/50 px-2.5 py-0.5 text-[10px] uppercase tracking-widest text-gold-soft">
                      {frame.tag}
                    </span>
                    <p className="mt-2 font-display text-lg font-semibold leading-snug">{frame.title}</p>
                    <p className="mt-0.5 text-xs text-ivory/75">Video reel coming soon</p>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-center text-xs text-muted-foreground">
              <span>New lookbook reels will be added here shortly.</span>
              {isAdmin && (
                <Link to="/admin#reels" className="font-medium text-primary underline underline-offset-4">
                  Upload your first video in Shop Admin →
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {activeIndex !== null && visibleReels[activeIndex] && (
        <ReelLightbox
          reels={visibleReels}
          index={activeIndex}
          onClose={() => setActiveIndex(null)}
          onSelect={(idx) => setActiveIndex(idx)}
        />
      )}
    </section>
  );
}
