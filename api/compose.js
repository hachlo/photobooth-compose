const sharp = require("sharp");

const FRAME_BASE = "https://hachlo.github.io/photobooth/";
// Vị trí các ô trống của từng khung: [x, y, rộng, cao]
const WINDOWS = {
  my_4o_01: [[64, 64, 455, 455], [562, 64, 455, 455], [64, 562, 455, 455], [562, 562, 455, 455]],
  my_hk_01: [[93, 274, 821, 874]],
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
    const u = new URL(String(p.u || ""));
    if (!/^my_[A-Za-z0-9_]+$/.test(id) || !WINDOWS[id]) throw new Error("bad frame");
    if (u.hostname !== "firebasestorage.googleapis.com") throw new Error("bad host");
    u.port = "";
    const [photo, frame] = await Promise.all([get(u.toString()), get(FRAME_BASE + id + ".png")]);
    const meta = await sharp(frame).metadata();
    const layers = [];
    for (const [x, y, w, h] of WINDOWS[id]) {
      const buf = await sharp(photo).rotate().resize(w, h, { fit: "cover", position: "centre" }).toBuffer();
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
