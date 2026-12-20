const sharp = require("sharp");
const crypto = require("crypto");

const FRAME_BASE = "https://hachlo.github.io/photobooth/";
// Vị trí các ô trống của từng khung: [x, y, rộng, cao]
const WINDOWS = {
  my_4o_01: [[64, 64, 455, 455], [562, 64, 455, 455], [64, 562, 455, 455], [562, 562, 455, 455]],
  my_hk_02: [[64, 64, 455, 455], [562, 64, 455, 455], [64, 562, 455, 455], [562, 562, 455, 455]],
  my_molang_pool_01: [[65, 170, 468, 401], [548, 170, 467, 401], [65, 587, 467, 424], [548, 587, 467, 423]],
  my_yichae_01: [[43, 94, 454, 390], [579, 99, 402, 379], [75, 591, 418, 384], [551, 550, 469, 441]],
  my_hedgehog_01: [[86, 68, 882, 907]],
  my_sena_01: [[52, 66, 447, 418], [553, 47, 436, 436], [60, 570, 435, 458], [550, 568, 488, 482]],
  my_purin_01: [[75, 50, 917, 957]],
  my_angel_devil_01: [[44, 53, 988, 942]],
  my_cute_star_01: [[49, 28, 970, 953]],
  my_mochi_01: [[60, 71, 940, 913]],
  my_momoland_01: [[37, 103, 457, 433], [559, 93, 476, 442], [37, 555, 460, 444], [525, 560, 520, 449]],
  my_renjun_01: [[76, 164, 416, 330], [568, 167, 419, 360], [87, 620, 393, 340], [588, 594, 406, 418]],
  my_harufilm_01: [[72, 75, 438, 426], [586, 99, 398, 342], [64, 564, 448, 439], [557, 570, 444, 393]],
  my_asahi_01: [[48, 79, 450, 397], [575, 78, 443, 356], [53, 547, 435, 415], [608, 573, 405, 373]],
  my_tolo_01: [[86, 76, 402, 394], [568, 112, 461, 408], [82, 590, 388, 382], [563, 578, 469, 420]],
  my_bap_13: [[77, 131, 423, 377], [551, 124, 441, 385], [62, 575, 420, 401], [566, 551, 434, 438]],
  my_hwiyoung_01: [[39, 63, 469, 420], [550, 28, 490, 451], [58, 560, 427, 365], [552, 520, 485, 433]],
  my_haoday_01: [[73, 46, 442, 431], [578, 73, 420, 406], [71, 557, 441, 387], [608, 558, 392, 374]],
  my_harufilm_02: [[60, 44, 444, 492], [566, 66, 454, 475], [54, 574, 449, 461], [558, 580, 459, 430]],
  my_shinchan_01: [[234, 226, 303, 359], [551, 168, 353, 336], [258, 639, 320, 277], [587, 592, 278, 323]],
  my_haesun_02: [[64, 108, 416, 409], [572, 107, 445, 434], [58, 631, 420, 355], [560, 614, 452, 415]],
  my_bunbun_01: [[111, 128, 409, 403], [560, 128, 410, 403], [111, 562, 409, 385], [560, 562, 411, 385]],
  my_lidi_01: [[59, 42, 478, 393], [543, 42, 478, 393], [59, 440, 478, 396], [543, 440, 478, 396]],
  my_218boys_01: [[49, 83, 463, 404], [569, 83, 463, 404], [48, 554, 464, 407], [569, 554, 463, 406]],
  my_berry_01: [[105, 76, 417, 391], [558, 76, 417, 391], [105, 485, 417, 391], [558, 486, 417, 390]],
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
