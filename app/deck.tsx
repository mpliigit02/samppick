"use client";
import { useEffect, useRef } from "react";
import { materials } from "../lib/domain";

export function MaterialDeck() {
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    import("./deck-interaction").then(({ mountDeck }) => {
      if (!disposed && node.current) cleanup = mountDeck(node.current, materials);
    });
    return () => { disposed = true; cleanup?.(); };
  }, []);
  return <div className="material-deck" ref={node}>
    <div className="deck-heading">Kardus &amp; karton</div>
    <p>Pastikan kering. Lipat kardus dan pisahkan lakban.</p>
    <a href="#catalog">Buka katalog</a>
  </div>;
}
export function HomeMotion() {
  useEffect(() => {
    let disposed = false, cleanup: (() => void) | undefined;
    import("./home-motion").then(({ mountMotion }) => {
      if (!disposed) cleanup = mountMotion();
    });
    return () => { disposed = true; cleanup?.(); };
  }, []);
  return null;
}
