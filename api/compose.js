const sharp = require("sharp");

const FRAME_BASE = "https://hachlo.github.io/photobooth/";
// Vị trí các ô trống của từng khung: [x, y, rộng, cao]
const WINDOWS = {
  my_4o_01: [[64, 64, 455, 455], [562, 64, 455, 455], [64, 562, 455, 455], [562, 562, 455, 455]],
  my_hk_02: [[64, 64, 455, 455], [562, 64, 455, 455], [64, 562, 455, 455], [562, 562, 455, 455]],
  my_sontung_01: [[0, 0, 1024, 1024]],
  my_dog_bakery: [[65, 93, 462, 432], [553, 93, 462, 432], [65, 553, 462, 438], [553, 553, 462, 438]],
  my_hk_01: [[93, 274, 821, 874]],
  my_toion_01: [[0, 0, 1080, 1389]],
  my_uneti_70: [[0, 0, 1080, 1080]],
  my_molang_01: [[90, 276, 436, 328], [554, 276, 436, 328], [90, 634, 436, 345], [554, 634, 436, 345]],
  my_campha_02: [[76, 129, 446, 320], [557, 129, 447, 320], [72, 473, 450, 315], [550, 473, 454, 315]
  ],
};

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("fetch " + r.status);
  return Buffer.from(await r.arrayBuffer());
}

module.exports = async (req, res) => {
  try {
    const k = String(req.query.k || "").replace(/\.jpg$/i, "");
    const p = JSON.parse(Buffer.from(k, "base64url").toString("utf8"));
    const id = String(p.f || "");
    if (!/^my_[A-Za-z0-9_]+$/.test(id) || !WINDOWS[id]) throw new Error("bad frame");
    const urls = (Array.isArray(p.u) ? p.u : [p.u]).slice(0, WINDOWS[id].length).map((x) => {
      const uu = new URL(String(x || ""));
      if (uu.hostname !== "firebasestorage.googleapis.com") throw new Error("bad host");
      uu.port = "";
      return uu.toString();
    });
    if (!urls.length) throw new Error("no photo");
    const [photos, frame] = await Promise.all([Promise.all(urls.map(get)), get(FRAME_BASE + id + ".png")]);
    const meta = await sharp(frame).metadata();
    const layers = [];
    for (let i = 0; i < WINDOWS[id].length; i++) {
      const [x, y, w, h] = WINDOWS[id][i];
      const buf = photos[i]
        ? await sharp(photos[i]).rotate().resize(w, h, { fit: "cover", position: "centre" }).toBuffer()
        : await sharp({ create: { width: w, height: h, channels: 3, background: "#f6dce7" } }).png().toBuffer();
      layers.push({ input: buf, left: x, top: y });
    }
    layers.push({ input: frame, left: 0, top: 0 });
    const out = await sharp({ create: { width: meta.width, height: meta.height, channels: 3, background: "#ffffff" } })
      .composite(layers).jpeg({ quality: 92 }).toBuffer();
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.status(200).send(out);
  } catch (e) {
    res.status(500).send("error: " + e.message);
  }
};
