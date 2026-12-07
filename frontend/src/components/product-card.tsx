import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, ShoppingBag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { discountPercent, formatINR } from "@/lib/pricing";
import { productImages, useShopActions, useWishlist, type Product } from "@/lib/shop";
import { cn } from "@/lib/utils";

export function ProductCard({ product }: { product: Product }) {
  const { addToCart, toggleWishlist } = useShopActions();
  const { data: wishlist } = useWishlist();
  const saved = !!wishlist?.some((w) => w.product.id === product.id);
  const off = discountPercent(product.price, product.mrp);
  const available = product.inStock && (product.stock ?? 1) > 0;
  const lowStock = available && typeof product.stock === "number" && product.stock <= 5;
  const images = productImages(product);
  const [imgIdx, setImgIdx] = useState(0);

  useEffect(() => {
    setImgIdx(0);
  }, [product.id]);

  const currentImg = images[imgIdx] ?? images[0] ?? "";
  const hasGallery = images.length > 1;
  const step = (delta: number) => setImgIdx((i) => (i + delta + images.length) % images.length);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-gold">
      <div className="relative aspect-square overflow-hidden bg-muted">
        <img
          src={currentImg}
          alt={product.name}
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {hasGallery && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => step(-1)}
              className="absolute left-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-primary shadow transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => step(1)}
              className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-primary shadow transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronRight className="size-4" />
            </button>
            <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/45 px-2 py-1 backdrop-blur-xs">
              {images.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  aria-label={`View photo ${idx + 1}`}
                  onClick={() => setImgIdx(idx)}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    idx === imgIdx ? "w-4 bg-ivory" : "w-1.5 bg-ivory/55",
                  )}
                />
              ))}
            </div>
          </>
        )}
        {off > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
            {off}% off
          </span>
        )}
        {lowStock && (
          <span className="absolute bottom-3 left-3 rounded-full bg-background/90 px-2.5 py-0.5 text-[11px] font-medium text-primary shadow">
            Only {product.stock} left
          </span>
        )}
        <button
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          onClick={() => toggleWishlist.mutate(product.id)}
          className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-background/90 shadow transition-transform hover:scale-110"
        >
          <Heart className={cn("size-4 text-primary", saved && "fill-primary")} />
        </button>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="eyebrow text-[0.65rem] text-gold">{product.category}</p>
        <h3 className="mt-1 font-display text-lg font-semibold leading-tight text-foreground">
          {product.name}
        </h3>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-semibold text-primary">{formatINR(product.price)}</span>
          {off > 0 && (
            <span className="text-sm text-muted-foreground line-through">{formatINR(product.mrp!)}</span>
          )}
        </div>
        <Button
          variant="royal"
          size="sm"
          className="mt-4 w-full rounded-full"
          disabled={!available || addToCart.isPending}
          onClick={() => addToCart.mutate(product.id)}
        >
          <ShoppingBag /> {available ? "Add to cart" : "Out of stock"}
        </Button>
      </div>
    </article>
  );
}
