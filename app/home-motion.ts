import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate } from "motion";
import Lenis from "lenis";
export function mountMotion() {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let release = () => {};
  const setup = () => {
    release();
    release = () => {};
    if (preference.matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const scroll = new Lenis({ autoRaf: true, anchors: false, prevent: el => !!el.closest(".sidebar,.modal,.modal-backdrop") });
    scroll.on("scroll", ScrollTrigger.update);
    const ctx = gsap.context(() => {
      gsap.to(".editorial-photo", { yPercent: 5, ease: "none", scrollTrigger: { trigger: ".editorial", start: "top top", end: "bottom top", scrub: true } });
    });
    const intro = animate(".intro-copy", { y: [9, 0], opacity: [0.8, 1] }, { duration: 0.45 });
    release = () => { intro.stop(); ctx.revert(); scroll.destroy(); };
  };
  setup();
  preference.addEventListener("change", setup);
  return () => { preference.removeEventListener("change", setup); release(); };
}
