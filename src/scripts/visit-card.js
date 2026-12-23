// The small card that offers a visit back as a dance. Loaded only when there is something to offer.
import "../styles/visit-card.css";

export function makeCard(onWatch, onClose) {
  const card = document.createElement("section");
  card.className = "visit-card";
  card.setAttribute("aria-label", "Your visit as a dance");
  card.innerHTML = `
    <h2>Your visit looked like a dance.</h2>
    <button type="button" class="btn" data-watch>Watch it</button>
    <p>Your movements never leave this device.</p>
    <button type="button" class="x" aria-label="Close">×</button>`;
  const shut = (then) => { card.remove(); then(); };
  card.querySelector("[data-watch]").addEventListener("click", () => shut(onWatch));
  card.querySelector(".x").addEventListener("click", () => shut(onClose));
  card.addEventListener("keydown", (e) => { if (e.key === "Escape") shut(onClose); });
  return card;
}
