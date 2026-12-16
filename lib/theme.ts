export const THEME_KEY = "skillster-theme";

/**
 * Körs i <head> innan sidan ritas, så att rätt tema syns direkt utan blink.
 * Sparat val per enhet (localStorage); annars följer det enhetens inställning.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
