/**
 * Runs in <head> before the first paint, so the page never flashes the wrong theme.
 * Order: the visitor's saved choice ("theme" in localStorage), else their device setting.
 * Shared by the public site and the admin. Without JavaScript the site stays dark.
 */
export const THEME_KEY = 'theme';

export const themeScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}})()`;
