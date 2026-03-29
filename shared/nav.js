/**
 * nav.js — Discrete Mathematics Lab
 * Injects a "Back to Hub" navigation link into any game page.
 *
 * Usage: include at the bottom of a game's <body>:
 *   <script src="../shared/nav.js"></script>
 *   (adjust path depth for nested directories)
 *
 * The script auto-detects the relative path to index.html based on
 * the current page's depth in the directory tree.
 */

(function () {
    'use strict';

    /** Resolve the path back to the root index.html from the current page. */
    function resolveHubPath() {
        var path = window.location.pathname;

        // When opened as a file:// URL the pathname may be the full file path.
        // Count how many directory levels deep we are relative to the project root.
        // Strategy: walk up until we find ourselves at the top-level index.html.
        // As a simple heuristic, count the number of '/' separators in the path
        // that come after the project root segment.

        // Split on '/' and remove empty parts.
        var parts = path.split('/').filter(function (p) { return p.length > 0; });

        // The root index.html is one level up for first-level game dirs (e.g. game_of_life/),
        // two levels up for nested dirs (e.g. von_neumann_game/levels/), etc.
        // We determine depth by checking whether the current file is index.html and
        // how many directories sit above it compared to the project root.

        // Find the segment that looks like it's the immediate game directory
        // (parent of the current HTML file). If we're at depth 1 (game/index.html)
        // we need '../index.html'. At depth 2 we need '../../index.html', etc.

        // Count depth: number of path segments ABOVE the current file, minus the
        // segments that belong to the project root itself (which we can't know for
        // sure, but we can rely on the caller placing this script at the right depth).

        // Simplest reliable approach: count directory separators from the current
        // document's location relative to the document.
        var href = window.location.href;

        // Remove the filename portion to get the directory URL.
        var dirUrl = href.substring(0, href.lastIndexOf('/') + 1);

        // Count slashes in the path portion (excluding protocol and host for http,
        // or the leading slashes for file://).
        var pathPortion = dirUrl.replace(/^(file:\/\/|https?:\/\/[^/]+)/, '');
        var depth = (pathPortion.match(/\//g) || []).length;

        // For a single-level game dir the path looks like /abs/path/to/game_dir/
        // which gives depth >= 2. We want one '../' per directory level above root.
        // Since we can't know the absolute root, we use the script's own src path
        // to figure out how many levels up 'shared/' lives.
        var scriptEl = document.currentScript ||
            (function () {
                var scripts = document.getElementsByTagName('script');
                return scripts[scripts.length - 1];
            }());

        if (scriptEl) {
            var src = scriptEl.getAttribute('src') || '';
            // src is something like '../shared/nav.js' or '../../shared/nav.js'
            var ups = (src.match(/\.\.\//g) || []).length;
            if (ups === 0) {
                // Script is at same level as index.html — we ARE the hub page
                return null;
            }
            var prefix = '';
            for (var i = 0; i < ups; i++) { prefix += '../'; }
            return prefix + 'index.html';
        }

        return '../index.html'; // safe fallback
    }

    function inject() {
        var hubPath = resolveHubPath();

        // If we're on the hub page itself, don't inject a back nav.
        if (!hubPath) return;

        // Build the element.
        var nav = document.createElement('nav');
        nav.className = 'dm-back-nav';
        nav.setAttribute('aria-label', 'Back to hub');

        var link = document.createElement('a');
        link.href = hubPath;
        link.title = 'Discrete Mathematics Lab';

        var arrow = document.createElement('span');
        arrow.className = 'back-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '\u2190'; // ←

        var label = document.createTextNode(' Discrete Mathematics Lab');

        link.appendChild(arrow);
        link.appendChild(label);
        nav.appendChild(link);

        // Insert as first child of .container, or as first child of <body>.
        var container = document.querySelector('.container') ||
                         document.querySelector('main') ||
                         document.body;
        container.insertBefore(nav, container.firstChild);
    }

    // Run after DOM is ready.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inject);
    } else {
        inject();
    }
}());
