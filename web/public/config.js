// Runtime config: edit after deploying, no rebuild needed.
// Leave apiUrl empty to keep all data on each device (default).
// To share one gym across devices, run the API in /backend and set its URL here
// (staff can also enter it in Settings → Server sync):
// window.GYMNEST_CONFIG = { apiUrl: "https://api.your-gym.com" };
window.GYMNEST_CONFIG = window.GYMNEST_CONFIG || { apiUrl: "" };
