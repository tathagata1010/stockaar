/**
 * Runs before the page is drawn. The stylesheet alone animates each chart ("draw-" keyframes in
 * globals.css); this only makes a chart that is further down wait until it is reached. It touches
 * no attribute, so React never notices, and without it every chart is simply there, finished.
 */
export const motionScript = `
(function() {
  if (!('IntersectionObserver' in window) || !Element.prototype.getAnimations || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var held = new WeakMap(), known = new WeakSet();
  var near = new IntersectionObserver(function(entries) {
    entries.forEach(function(e) {
      var a = held.get(e.target);
      if (!a || e.isIntersecting) { near.unobserve(e.target); held.delete(e.target); }
      if (!a) return;
      if (!e.isIntersecting) a.cancel(); else if (a.playState !== 'running') a.play();
    });
  });
  addEventListener('animationstart', function(e) {
    if (e.animationName.indexOf('draw-') !== 0) return;
    var a = e.target.getAnimations().filter(function(x) { return x.animationName === e.animationName; })[0];
    if (!a || known.has(a)) return;
    known.add(a); held.set(e.target, a); near.unobserve(e.target); near.observe(e.target);
  }, true);
})();
`.trim();
