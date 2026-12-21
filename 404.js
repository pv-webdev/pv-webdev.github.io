// same language rule as the sites: saved choice, else the browser's, else Polish
const T = {
  en: { h: "This page doesn't exist", p: "The address may have changed or has a typo. All projects are in the portfolio.", a: "Back to the portfolio" },
  uk: { h: "Такої сторінки немає", p: "Адреса могла змінитися або містить помилку. Усі проєкти є в портфоліо.", a: "Повернутися до портфоліо" },
  ru: { h: "Такой страницы нет", p: "Адрес мог измениться или в нём опечатка. Все проекты есть в портфолио.", a: "Вернуться в портфолио" },
};
let lang = null;
try { lang = localStorage.getItem("hub-lang"); } catch {}
if (!lang) lang = (navigator.languages || []).map(l => l.slice(0, 2).toLowerCase()).find(c => c === "pl" || T[c]);
if (T[lang]) {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-t]").forEach(el => (el.textContent = T[lang][el.dataset.t]));
}
