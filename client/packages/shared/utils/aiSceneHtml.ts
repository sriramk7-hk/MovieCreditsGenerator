import type { ManifestItem } from '../types/project.types';

/** Convert a single credit role (any shape) to its HTML markup. */
export function serializeRole(role: any): string {
  const entries = (role.entries as any[])
    .filter((e: any) => e.itemType !== 'text-block')
    .map((e: any) =>
      e.characterName
        ? `<span class="credit-entry">${e.name}</span><span class="credit-character"> ${e.characterName}</span>`
        : `<span class="credit-entry">${e.name}</span>`,
    )
    .join('');
  return `<div class="credit-role"><div class="credit-role-title">${role.title}</div><div class="credit-role-entries">${entries}</div></div>`;
}

/**
 * Convert a sequence's renderManifest to an HTML string.
 * Falls back to all roles from every department when the manifest is empty
 * (freshly created ai-html sequence with no explicit item selection).
 */
export function serializeManifest(
  manifest: ManifestItem[],
  departments: Array<{ roles: any[] }>,
): string {
  if (!manifest.length) {
    return departments.flatMap((d) => d.roles.map(serializeRole)).join('\n');
  }

  return manifest
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((item) => {
      if (item.itemType === 'image') {
        return `<img class="credit-image" src="${item.imageUrl ?? ''}" style="max-width:${item.imageWidth ?? 400}px;max-height:${item.imageHeight ?? 400}px;object-fit:${item.imageObjectFit ?? 'contain'};border-radius:${item.imageBorderRadius ?? 0}px;opacity:${item.imageOpacity ?? 1};" />`;
      }
      if (item.itemType === 'text-block') {
        return `<div class="credit-text" style="max-width:${item.width ? item.width + 'px' : '100%'}">${item.textContent ?? ''}</div>`;
      }
      for (const dept of departments) {
        const role = dept.roles.find(
          (r: any) => String(r._id ?? r.id) === item.targetId,
        );
        if (!role) continue;
        return serializeRole(role);
      }
      return '';
    })
    .join('\n');
}

/**
 * CSS injected into every AI scene to guarantee #manifest-root is always
 * in normal document flow and visible, regardless of what the AI generated.
 */
export const MANIFEST_ROOT_SAFETY_CSS = `
#manifest-root{opacity:1!important;visibility:visible!important;display:block!important;position:static!important;transform:none!important;animation:none!important;}
`.trim();

/**
 * Inject manifestHtml into the #manifest-root slot within an HTML string.
 * Uses a function-form replace (safe against $ in credit names) and
 * tolerates extra attributes on the manifest-root element.
 */
export function injectManifest(html: string, manifestHtml: string): string {
  if (html.includes('id="manifest-root"')) {
    return html.replace(
      /(id="manifest-root"[^>]*>)/,
      (_, tag: string) => tag + manifestHtml,
    );
  }
  if (html.includes('</body>')) {
    return html.replace(
      '</body>',
      `<div id="manifest-root">${manifestHtml}</div>\n</body>`,
    );
  }
  return html + `<div id="manifest-root">${manifestHtml}</div>`;
}

/**
 * Inject a block of HTML into the document's <head>.
 * Prepends to the document if no <head> tag is present.
 */
export function injectIntoHead(html: string, headContent: string): string {
  if (html.includes('</head>')) {
    return html.replace('</head>', `${headContent}\n</head>`);
  }
  return headContent + '\n' + html;
}

/**
 * Build the <head> injection block for server-side (Remotion) frame rendering.
 *
 * What it does:
 *  1. Exposes window.currentVideoFrame / window.videoFps for JS animation loops.
 *  2. Immediately injects a global CSS rule to PAUSE all animations — before the
 *     browser paints a single frame — so they never auto-play from their `from {}`
 *     state (which is typically opacity:0 / off-screen).
 *  3. After DOMContentLoaded, scrubs every animated element by setting a negative
 *     animation-delay equal to the elapsed seconds. This makes each element render
 *     at exactly the right point in its animation timeline for the given frame.
 *
 * Without scrubbing, CSS-animated credits are permanently invisible because each
 * iframe load restarts the animation at t=0 and the screenshot is taken almost
 * immediately (no time for opacity to progress from 0→1).
 */
export function buildRenderFrameScript(frame: number, fps: number): string {
  const elapsed = frame / fps;
  return `<script>
window.currentVideoFrame=${frame};
window.videoFps=${fps};
(function(){
  var _p=document.createElement('style');
  _p.textContent='*{animation-play-state:paused!important;}';
  document.head.appendChild(_p);
  var _e=${elapsed};
  function _scrub(){
    var els=document.querySelectorAll('*');
    for(var i=0;i<els.length;i++){
      var cs=getComputedStyle(els[i]);
      var n=cs.animationName;
      if(!n||n==='none')continue;
      var d=parseFloat(cs.animationDelay)||0;
      els[i].style.animationDelay=(d-_e)+'s';
    }
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',_scrub);
  }else{_scrub();}
})();
</script>`;
}
