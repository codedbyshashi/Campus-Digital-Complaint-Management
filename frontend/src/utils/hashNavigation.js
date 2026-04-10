export function scrollToHash(hash) {
  const id = String(hash || "").replace(/^#/, "");
  if (!id) return false;

  const element = document.getElementById(id);
  if (!element) return false;

  element.scrollIntoView({ behavior: "smooth", block: "start" });
  return true;
}

export function handleSamePageHashNavigation(event, navigate, location, target) {
  if (!target || !target.includes("#")) return false;

  const url = new URL(target, window.location.origin);
  const samePath = location.pathname === url.pathname && location.search === url.search;
  if (!samePath) return false;

  event.preventDefault();

  if (location.hash !== url.hash) {
    navigate(`${url.pathname}${url.search}${url.hash}`);
  }

  window.requestAnimationFrame(() => {
    scrollToHash(url.hash);
  });

  return true;
}
