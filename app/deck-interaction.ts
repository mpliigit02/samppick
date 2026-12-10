import { createApp, h, ref } from "vue";
import { animate } from "animejs";
type Material = { name: string; prep: string; price: number };
export function mountDeck(host: HTMLElement, materials: Material[]) {
  const app = createApp({
    setup() {
      const index = ref(1);
      const move = (step: number) => {
        index.value = (index.value + step + materials.length) % materials.length;
        const target = host.querySelector(".material-copy");
        if (target && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
          animate(target, { opacity: [0.55, 1], translateY: [4, 0], duration: 250 });
      };
      const control = (step: number, label: string) =>
        h("button", { type: "button", "aria-label": label, title: label, onClick: () => move(step) }, step < 0 ? "‹" : "›");
      return () => h("div", { class: "deck-inner" }, [
        h("div", { class: "material-copy", "aria-live": "polite" }, [
          h("div", { class: "deck-heading" }, materials[index.value].name),
          h("p", materials[index.value].prep)
        ]),
        h("div", { class: "deck-tools" }, [
          h("a", { href: "#catalog" }, "Buka katalog"),
          h("div", { class: "deck-controls" }, [control(-1, "Material sebelumnya"), control(1, "Material berikutnya")])
        ])
      ]);
    }
  });
  app.mount(host);
  return () => app.unmount();
}
