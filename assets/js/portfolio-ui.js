"use strict";

// Keep direct image links as the fallback when modal dialogs are unavailable.
const dialog = document.querySelector("#figure-dialog");
if (dialog?.showModal) {
  const preview = dialog.querySelector("img");
  const title = dialog.querySelector("h2");
  let trigger;
  document.querySelectorAll("[data-expand-image]").forEach(link => {
    link.addEventListener("click", event => {
      // Preserve normal browser behavior for modified clicks.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      preview.src = link.href;
      preview.alt = link.closest("figure").querySelector("img").alt;
      title.textContent = link.dataset.imageTitle;
      dialog.showModal();
    });
  });
  dialog.addEventListener("close", () => {
    // Restore the reading position and stop loading the enlarged asset.
    preview.removeAttribute("src");
    trigger?.focus();
  });
}
