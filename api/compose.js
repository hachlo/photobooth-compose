const sharp = require("sharp");
const crypto = require("crypto");

const FRAME_BASE = "https://hachlo.github.io/photobooth/";
// Vị trí các ô trống của từng khung: [x, y, rộng, cao]
const WINDOWS = {
  my_4o_01: [[64, 64, 455, 455], [562, 64, 455, 455], [64, 562, 455, 455], [562, 562, 455, 455]],
  my_hk_02: [[64, 64, 455, 455], [562, 64, 455, 455], [64, 562, 455, 455], [562, 562, 455, 455]],
  my_molang_pool_01: [[65, 170, 468, 401], [548, 170, 467, 401], [65, 587, 467, 424], [548, 587, 467, 423]],
  my_harufilm_01: [[72, 75, 438, 426], [586, 99, 398, 342], [64, 564, 448, 439], [557, 570, 444, 393]],
  my_molang_summer_01: [[104, 181, 427, 394], [549, 182, 427, 394], [104, 592, 427, 418], [549, 592, 428, 418]],
  my_oermore_01: [[73, 92, 452, 433], [550, 92, 445, 434], [73, 606, 454, 408], [550, 602, 451, 399]],
  my_pinkstars_01: [[76, 49, 445, 430], [559, 49, 446, 430], [76, 511, 446, 429], [560, 511, 446, 429]],
  my_quack_01: [[88, 156, 419, 375], [567, 157, 427, 372], [88, 579, 426, 379], [566, 575, 423, 385]],
  my_apple_01: [[79, 222, 444, 410], [525, 503, 457, 406]],
  my_sontung_01: [[0, 0, 1024, 1024]],
  my_dog_bakery: [[65, 93, 462, 432], [553, 93, 462, 432], [65, 553, 462, 438], [553, 553, 462, 438]],
  my_hk_01: [[93, 274, 821, 874]],
  my_chuthe_01: [[0, 0, 1024, 1024]],
  my_toion_01: [[0, 0, 1080, 1389]],
  my_uneti_70: [[0, 0, 1080, 1080]],
  my_molang_01: [[90, 276, 436, 328], [554, 276, 436, 328], [90, 634, 436, 345], [554, 634, 436, 345]],
  my_campha_02: [[76, 129, 446, 320], [557, 129, 447, 320], [72, 473, 450, 315], [550, 473, 454, 315]
  ],
};

const PB_KEY = process.env.PB_KEY || "";   // trùng PB_KEY trong script; đặt trong Vercel → Environment Variables
function pbDecrypt(k) {
  const raw = Buffer.from(k, "base64url");
  if (raw.length < 12 + 16 + 2) throw new Error("bad link");
  const nonce = raw.subarray(0, 12), tag = raw.subarray(raw.length - 16), ct = raw.subarray(12, raw.length - 16);
  const kE = crypto.createHmac("sha256", PB_KEY).update("enc").digest();
  const kM = crypto.createHmac("sha256", PB_KEY).update("mac").digest();
  const want = crypto.createHmac("sha256", kM).update(Buffer.concat([nonce, ct])).digest().subarray(0, 16);
  if (!crypto.timingSafeEqual(want, tag)) throw new Error("bad link");
  const pt = Buffer.alloc(ct.length);
  for (let i = 0; i < ct.length; i += 32) {
    const ctr = Buffer.from([(i / 32) >> 8 & 255, (i / 32) & 255]);
    const ks = crypto.createHmac("sha256", kE).update(Buffer.concat([nonce, ctr])).digest();
    for (let j = 0; j < 32 && i + j < ct.length; j++) pt[i + j] = ct[i + j] ^ ks[j];
  }
  const o = JSON.parse(pt.toString("utf8"));
  if (!o.e || Date.now() > o.e) throw new Error("link expired");
  return o.d;
}

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("fetch " + r.status);
  return Buffer.from(await r.arrayBuffer());
}

module.exports = async (req, res) => {
  try {
    const k = String(req.query.k || "").replace(/\.jpg$/i, "");
    if (!PB_KEY) throw new Error("server chua cau hinh");
    const p = pbDecrypt(k);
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
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).send(out);
  } catch (e) {
    res.status(500).send("error: " + e.message);
  }
};
