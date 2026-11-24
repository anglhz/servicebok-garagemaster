export const DEMO_KEY = "servicebok_demo";
export const isDemoMode = () => {
  try { return sessionStorage.getItem(DEMO_KEY) === "1"; } catch { return false; }
};
export const enterDemo = () => sessionStorage.setItem(DEMO_KEY, "1");
export const exitDemo = () => sessionStorage.removeItem(DEMO_KEY);
export const DEMO_BLOCKED_MESSAGE = "Inte tillgängligt i demoläget – skapa ett konto för att spara";
