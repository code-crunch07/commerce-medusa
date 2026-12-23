/* Finds a hand in a picture, on the customer's own device. It runs apart from the page, and next.config.ts serves it with a rule that lets it reach this website only.
   MediaPipe would otherwise send usage statistics to Google; it stops trying after the first refusal. The pictures themselves are never sent anywhere. */
const load = self.fetch.bind(self);
self.fetch = (url, o) => new URL(url instanceof Request ? url.url : url, self.location.href).origin === self.location.origin ? load(url, o) : Promise.reject(new Error("Blocked"));
const at = new URL("./1/", self.location.href).href;
let finder, mode = "IMAGE";
const start = async () => {
  const { FilesetResolver, HandLandmarker } = await import(`${at}vision_bundle.mjs`), files = await FilesetResolver.forVisionTasks(at.slice(0, -1), true);
  finder = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${at}hand_landmarker.task`, delegate: "CPU" }, runningMode: mode, numHands: 1 });
};
self.onmessage = async ({ data: { id, pic, live } }) => {
  try {
    if (!pic) { await start(); return self.postMessage({ id, ok: true }); }
    const want = live ? "VIDEO" : "IMAGE"; if (want !== mode) { await finder.setOptions({ runningMode: want }); mode = want; }
    const r = live ? finder.detectForVideo(pic, performance.now()) : finder.detect(pic), a = r.landmarks[0]; pic.close();
    self.postMessage({ id, ok: true, hand: a ? { at: a, real: r.worldLandmarks[0], right: r.handedness[0][0].categoryName === "Right" } : null });
  } catch (e) { self.postMessage({ id, ok: false, why: String(e) }); }
};
