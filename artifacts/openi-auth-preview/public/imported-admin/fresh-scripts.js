/* Load administrative handlers in order without reusing stale browser assets.
   This does not change authentication or any financial operation. */
(async function () {
  const visit = Date.now().toString();
  const scripts = [
    "recipient-number.js",
    "transaction-history.js",
    "user-maintenance.js",
    "user-search.js",
    "support-inbox.js",
    "admin.js",
  ];
  try {
    for (const file of scripts) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `/imported-admin/${file}?visit=${visit}`;
        script.onload = resolve;
        script.onerror = () => reject(new Error("Chargement de l’administration interrompu. Rechargez la page."));
        document.body.appendChild(script);
      });
    }
  } catch (error) {
    const notice = document.getElementById("admin-error");
    if (notice) {
      notice.textContent = error.message;
      notice.hidden = false;
    }
  }
})();
