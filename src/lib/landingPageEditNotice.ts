import { EDIT_FLAG_COOKIE } from "@/sanity/editMode"

/**
 * The ad landing pages (/au, /uk, /us, /sea) are raw HTML route handlers
 * built from TypeScript content files, outside Sanity, so the inline editor
 * has nothing to edit on them. When a browser with edit mode on opens one,
 * this script says so in a popup instead of leaving the editor silent.
 * It reads the same flag cookie EditModeLoader reads; ordinary visitors see nothing.
 */
const NOTICE_SCRIPT = `<script>
(function(){
  if (document.cookie.split("; ").indexOf("${EDIT_FLAG_COOKIE}=1") < 0) return;
  var exit = "/api/internal/edit/disable?path=" + encodeURIComponent(location.pathname);
  var wrap = document.createElement("div");
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-labelledby", "fr-edit-notice-title");
  wrap.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.55);padding:16px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif";
  wrap.innerHTML =
    '<div style="background:#fff;color:#0f172a;max-width:440px;width:100%;border-radius:14px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.25)">' +
    '<h2 id="fr-edit-notice-title" style="margin:0 0 8px;font-size:18px;font-weight:700">Not editable here</h2>' +
    '<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#334155">This is an ad landing page. It sits outside the CMS, so the inline editor cannot change it. Ask the web team for copy changes.</p>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">' +
    '<button type="button" data-close style="min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;padding:10px 18px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:14px;cursor:pointer">View page</button>' +
    '<a href="' + exit + '" style="min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;padding:10px 18px;border-radius:8px;background:#0f172a;color:#fff;font-size:14px;text-decoration:none">Exit edit mode</a>' +
    '</div></div>';
  function close(){ wrap.remove(); document.removeEventListener("keydown", onKey); }
  function onKey(e){ if (e.key === "Escape") close(); }
  wrap.addEventListener("click", function(e){ if (e.target === wrap || e.target.hasAttribute("data-close")) close(); });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(wrap);
  var btn = wrap.querySelector("[data-close]"); if (btn) btn.focus();
})();
</script>`

export function withEditNotice(html: string): string {
  return html.replace(/<\/body>/i, `${NOTICE_SCRIPT}\n</body>`)
}
