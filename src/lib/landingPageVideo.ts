import { STAR_AVIATION_VIDEO } from "@/data/featuredVideos"

/**
 * The Star Aviation case study video for the ad landing pages, placed right
 * above the proof band. Plain HTML like the rest of the page: a poster button
 * that swaps itself for the YouTube iframe on click, so nothing loads from
 * YouTube until the visitor asks for it. Copy left, video right from 900px,
 * like the VcVideo sections on the main site. Pure, exported for tests.
 */
export function renderVideoSection(video = STAR_AVIATION_VIDEO): string {
  const id = video.id
  const title = video.title.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
  const embed = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`
  return `<style>${LP_VIDEO_CSS}</style>
<section class="lpv" id="case-study-video">
<div class="lpv-wrap">
<div class="lpv-copy">
<p class="lpv-eyebrow">Case study</p>
<h2 class="lpv-h2">How Star Aviation runs sales on <em>monday CRM</em></h2>
<p class="lpv-lead">Star Aviation shares how monday CRM changed the way their team sells.</p>
</div>
<div class="lpv-frame">
<button type="button" class="lpv-play" aria-label="Play video: ${title}" data-src="${embed}" onclick="var f=document.createElement('iframe');f.src=this.dataset.src;f.title=this.getAttribute('aria-label').replace('Play video: ','');f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';f.allowFullscreen=true;this.replaceWith(f)">
<img src="https://i.ytimg.com/vi/${id}/${video.poster ?? "maxresdefault"}.jpg" alt="" loading="lazy" decoding="async" width="1280" height="720">
<span class="lpv-icon" aria-hidden="true"></span>
</button>
</div>
</div>
</section>
`
}

/** Same tokens as LP_PROOF_CSS so the two bands read as one system. */
export const LP_VIDEO_CSS = `
.lpv{--lpv-brand:#8015e8;--lpv-fg:#0f0d14;--lpv-muted:rgba(15,13,20,.68);--lpv-mist:#f3f2f6;--lpv-line:rgba(15,13,20,.12);
background:#fff;padding:64px 0 0;font-family:Poppins,system-ui,sans-serif;color:var(--lpv-fg)}
.lpv *{box-sizing:border-box}
.lpv h2,.lpv p{text-align:left;max-width:none}
.lpv-wrap{max-width:1040px;margin:0 auto;padding:0 16px}
.lpv-eyebrow{display:inline-flex;align-items:center;gap:10px;height:32px;padding:0 14px 0 10px;border-radius:100px;background:var(--lpv-mist);border:1px solid var(--lpv-line);font:400 12px/1 'JetBrains Mono',ui-monospace,monospace;text-transform:uppercase;letter-spacing:.02em;margin:0}
.lpv-eyebrow::before{content:"";width:16px;height:8px;border-radius:4px;background:var(--lpv-brand);flex:none}
.lpv-h2{font-size:32px;font-weight:500;line-height:1.1;letter-spacing:-.03em;margin:24px 0 0;text-wrap:balance}
.lpv-h2 em{font-style:normal;color:var(--lpv-brand)}
.lpv-lead{font-size:16px;line-height:1.55;color:var(--lpv-muted);margin:18px 0 0;text-wrap:pretty}
.lpv-frame{position:relative;margin-top:32px;aspect-ratio:16/9;border-radius:16px;overflow:hidden;border:1px solid var(--lpv-line);background:#000}
.lpv-frame iframe,.lpv-play{position:absolute;inset:0;width:100%;height:100%;border:0}
.lpv-play{padding:0;cursor:pointer;background:#000}
.lpv-play img{width:100%;height:100%;object-fit:cover;display:block}
.lpv-icon{position:absolute;left:50%;top:50%;width:72px;height:72px;margin:-36px 0 0 -36px;border-radius:9999px;background:var(--lpv-brand);box-shadow:0 8px 24px rgba(128,21,232,.35);transition:transform .2s}
.lpv-icon::after{content:"";position:absolute;left:29px;top:22px;border-style:solid;border-width:14px 0 14px 22px;border-color:transparent transparent transparent #fff}
.lpv-play:hover .lpv-icon{transform:scale(1.06)}
@media (min-width:768px){.lpv{padding-top:96px}.lpv-h2{font-size:44px}.lpv-lead{font-size:18px}}
@media (min-width:900px){.lpv-wrap{display:grid;grid-template-columns:5fr 7fr;gap:56px;align-items:center}.lpv-frame{margin-top:0}.lpv-h2{font-size:40px}}
`
