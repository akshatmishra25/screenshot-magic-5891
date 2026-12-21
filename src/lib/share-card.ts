import type { Album } from "@/lib/albums";
import type { TierId } from "@/lib/tiers";
import { tierById } from "@/lib/tiers";

const W = 1080;
const H = 1080;

export type ShareCardData = {
  album: Album;
  tier: TierId;
  body: string | null;
  profile: { display_name: string | null; username: string; avatar_url: string | null };
};

export type ProfileShareReviewItem = {
  album: Album;
  tier: TierId;
  body: string | null;
  likeCount: number;
};

export type ProfileShareCardData = {
  profile: {
    display_name: string | null;
    username: string;
    avatar_url: string | null;
    bio?: string | null;
  };
  stats: {
    reviewsCount: number;
    likesCount: number;
    followersCount: number;
  };
  topReviews: ProfileShareReviewItem[];
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 8000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/** Resolve a Tailwind tier text class to a concrete CSS color for canvas drawing. */
function tierColor(tier: TierId): string {
  const probe = document.createElement("span");
  probe.className = tierById(tier).text;
  probe.style.display = "none";
  document.body.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color || "#1DB954";
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) {
    const last = lines[maxLines - 1];
    if (last) lines[maxLines - 1] = `${last.replace(/[\s,.;:]+$/, "")}…`;
  }
  return lines;
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  coverImg: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  radius: number,
  hues: [number, number],
) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.fillStyle = "#18181b";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.clip();
  if (coverImg) {
    const scale = Math.max(size / coverImg.naturalWidth, size / coverImg.naturalHeight);
    const w = coverImg.naturalWidth * scale;
    const h = coverImg.naturalHeight * scale;
    ctx.drawImage(coverImg, x + (size - w) / 2, y + (size - h) / 2, w, h);
  } else {
    const ph = ctx.createLinearGradient(x, y, x + size, y + size);
    ph.addColorStop(0, `oklch(0.55 0.18 ${hues[0]})`);
    ph.addColorStop(1, `oklch(0.25 0.12 ${hues[1]})`);
    ctx.fillStyle = ph;
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawCanvasTierGlyph(
  ctx: CanvasRenderingContext2D,
  tier: TierId,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (tier === "holy_grail") {
    ctx.beginPath();
    ctx.moveTo(3.5, 17.5);
    ctx.lineTo(2.5, 7.5);
    ctx.lineTo(7.8, 11.2);
    ctx.lineTo(12, 4.5);
    ctx.lineTo(16.2, 11.2);
    ctx.lineTo(21.5, 7.5);
    ctx.lineTo(20.5, 17.5);
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4.5, 20);
    ctx.lineTo(19.5, 20);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(12, 13.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (tier === "active_rotation") {
    ctx.beginPath();
    ctx.arc(12, 12, 9, 0, Math.PI * 2);
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(12, 12, 5.8, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(12, 12, 5.8, Math.PI * 0.25, Math.PI * 0.75);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(12, 12, 2.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tier === "lofi_beats") {
    ctx.beginPath();
    ctx.arc(12, 12, 8, Math.PI, 0);
    ctx.stroke();

    roundRectPath(ctx, 3, 13.5, 4, 6.5, 2);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    roundRectPath(ctx, 17, 13.5, 4, 6.5, 2);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(9.5, 14.5);
    ctx.lineTo(9.5, 16.5);
    ctx.moveTo(12, 13.5);
    ctx.lineTo(12, 17.5);
    ctx.moveTo(14.5, 14.5);
    ctx.lineTo(14.5, 16.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(11, 5.5);
    ctx.lineTo(6.5, 9);
    ctx.lineTo(3.5, 9);
    ctx.lineTo(3.5, 15);
    ctx.lineTo(6.5, 15);
    ctx.lineTo(11, 18.5);
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(15.5, 9.5);
    ctx.lineTo(20.5, 14.5);
    ctx.moveTo(20.5, 9.5);
    ctx.lineTo(15.5, 14.5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTierPill(
  ctx: CanvasRenderingContext2D,
  tierId: TierId,
  label: string,
  accent: string,
  x: number,
  y: number,
  align: "left" | "center",
): number {
  ctx.font = "800 22px Manrope, sans-serif";
  const textW = ctx.measureText(label).width;
  const iconSize = 24;
  const iconGap = 12;
  const padX = 24;
  const chipW = Math.max(padX * 2 + iconSize + iconGap + textW, 170);
  const chipH = 46;
  const boxX = align === "center" ? x - chipW / 2 : x;

  ctx.save();
  roundRectPath(ctx, boxX, y, chipW, chipH, chipH / 2);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.16;
  ctx.fill();
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  const contentW = iconSize + iconGap + textW;
  const startX = boxX + (chipW - contentW) / 2;
  const centerY = y + chipH / 2;

  drawCanvasTierGlyph(ctx, tierId, startX + iconSize / 2, centerY, iconSize, accent);

  ctx.fillStyle = accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, startX + iconSize + iconGap, centerY + 1);
  ctx.textBaseline = "alphabetic";
  return chipH;
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  avatarImg: HTMLImageElement | null,
  displayName: string,
  x: number,
  y: number,
  size: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarImg) {
    const scale = Math.max(size / avatarImg.naturalWidth, size / avatarImg.naturalHeight);
    const w = avatarImg.naturalWidth * scale;
    const h = avatarImg.naturalHeight * scale;
    ctx.drawImage(avatarImg, x + (size - w) / 2, y + (size - h) / 2, w, h);
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#f5f5f5";
    ctx.font = `700 ${Math.round(size * 0.44)}px Manrope, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((displayName[0] || "L").toUpperCase(), x + size / 2, y + size / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
}

function drawCardFrame(ctx: CanvasRenderingContext2D, cardPad: number) {
  const cardW = W - cardPad * 2;
  const cardH = H - cardPad * 2;
  ctx.save();
  roundRectPath(ctx, cardPad, cardPad, cardW, cardH, 44);
  ctx.fillStyle = "rgba(18, 18, 20, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawWordmark(
  ctx: CanvasRenderingContext2D,
  wordmarkImg: HTMLImageElement | null,
  innerRight: number,
  centerY: number,
  fallbackColor: string,
) {
  if (wordmarkImg) {
    const wmH = 42;
    const wmW = (wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * wmH;
    ctx.drawImage(wordmarkImg, innerRight - wmW, centerY - wmH / 2, wmW, wmH);
  } else {
    ctx.textAlign = "right";
    ctx.fillStyle = fallbackColor;
    ctx.font = "800 30px Manrope, sans-serif";
    ctx.fillText("LYNIV", innerRight, centerY + 10);
  }
}

/** Renders the 1080x1080 share card. Returns null if the card cannot be drawn. */
export async function renderShareCard(data: ShareCardData): Promise<HTMLCanvasElement | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  try {
    await document.fonts.ready;
  } catch {
    /* fall back to system fonts */
  }

  const [hueA, hueB] = data.album.hues;
  const accent = tierColor(data.tier);
  const tier = tierById(data.tier);

  // Ambient backdrop derived from album hues
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, `oklch(0.24 0.08 ${hueA})`);
  bg.addColorStop(0.55, `oklch(0.14 0.04 ${hueB})`);
  bg.addColorStop(1, "oklch(0.11 0.02 250)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(260, 260, 0, 260, 260, 680);
  glow.addColorStop(0, `oklch(0.68 0.18 ${hueA} / 0.30)`);
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer glass card surface for clean framing and generous margins
  const cardPad = 60;
  drawCardFrame(ctx, cardPad);

  const innerX = cardPad + 56;
  const innerRight = W - cardPad - 56;
  const innerW = innerRight - innerX;

  const [coverImg, avatarImg, wordmarkImg] = await Promise.all([
    data.album.coverUrl ? loadImage(data.album.coverUrl) : Promise.resolve(null),
    data.profile.avatar_url ? loadImage(data.profile.avatar_url) : Promise.resolve(null),
    loadImage("/lyniv-wordmark.png"),
  ]);

  // Top header: Reviewer info on left, Lyniv wordmark on right
  const headerY = cardPad + 52;
  const avatarSize = 52;
  const name = data.profile.display_name || data.profile.username;

  drawAvatar(ctx, avatarImg, name, innerX, headerY, avatarSize);

  const textLeft = innerX + avatarSize + 16;
  ctx.textAlign = "left";
  ctx.fillStyle = "#f5f5f5";
  ctx.font = "700 25px Manrope, sans-serif";
  ctx.fillText(name, textLeft, headerY + 23);
  ctx.fillStyle = "rgba(245, 245, 245, 0.55)";
  ctx.font = "500 20px Manrope, sans-serif";
  ctx.fillText(`@${data.profile.username}`, textLeft, headerY + 49);

  drawWordmark(ctx, wordmarkImg, innerRight, headerY + avatarSize / 2, accent);

  const trimmedBody = data.body?.trim() ?? "";
  const chipLabel = tier.name.toUpperCase();

  if (trimmedBody) {
    // Editorial two-zone layout: album + meta on top, airy quote below
    const coverSize = 330;
    const coverY = headerY + avatarSize + 48;
    drawCover(ctx, coverImg, innerX, coverY, coverSize, 26, data.album.hues);

    const metaX = innerX + coverSize + 40;
    const metaW = innerRight - metaX;
    let metaY = coverY + 28;

    const pillH = drawTierPill(ctx, data.tier, chipLabel, accent, metaX, metaY, "left");
    metaY += pillH + 54;

    const titleFontSize = data.album.title.length > 26 ? 40 : 48;
    const titleLineH = titleFontSize + 10;
    ctx.fillStyle = "#f5f5f5";
    ctx.font = `800 ${titleFontSize}px Manrope, sans-serif`;
    ctx.textAlign = "left";
    const titleLines = wrapText(ctx, data.album.title, metaW, 2);
    titleLines.forEach((line, idx) => ctx.fillText(line, metaX, metaY + idx * titleLineH));

    metaY += titleLines.length * titleLineH + 14;
    ctx.fillStyle = "rgba(245, 245, 245, 0.65)";
    ctx.font = "500 26px Manrope, sans-serif";
    const artistLines = wrapText(ctx, `${data.album.artist} · ${data.album.year}`, metaW, 2);
    artistLines.forEach((line, idx) => ctx.fillText(line, metaX, metaY + idx * 34));

    const dividerY = coverY + coverSize + 48;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(innerX, dividerY);
    ctx.lineTo(innerRight, dividerY);
    ctx.stroke();

    // Open editorial quote zone
    const quoteTop = dividerY + 42;
    const quoteBottom = H - cardPad - 76;
    const quoteMaxH = quoteBottom - quoteTop;
    const quoteFontSize = trimmedBody.length > 150 ? 34 : 40;
    const quoteLineH = quoteFontSize + 16;

    ctx.font = `500 ${quoteFontSize}px Manrope, sans-serif`;
    const quoteLines = wrapText(ctx, `“${trimmedBody}”`, innerW - 36, 4);
    const totalQuoteH = quoteLines.length * quoteLineH;
    const quoteStartY = quoteTop + Math.max(0, (quoteMaxH - totalQuoteH) / 2) + quoteFontSize;

    // Subtle accent quote bar
    ctx.fillStyle = accent;
    ctx.save();
    roundRectPath(ctx, innerX, quoteStartY - quoteFontSize + 4, 5, totalQuoteH - 12, 3);
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "rgba(245, 245, 245, 0.92)";
    ctx.textAlign = "left";
    quoteLines.forEach((line, idx) => {
      ctx.fillText(line, innerX + 28, quoteStartY + idx * quoteLineH);
    });
  } else {
    // Clean centered showcase when no written note is attached
    const coverSize = 420;
    const coverX = (W - coverSize) / 2;
    const coverY = headerY + avatarSize + 48;
    drawCover(ctx, coverImg, coverX, coverY, coverSize, 32, data.album.hues);

    const pillY = coverY + coverSize + 48;
    const pillH = drawTierPill(ctx, data.tier, chipLabel, accent, W / 2, pillY, "center");

    const titleY = pillY + pillH + 62;
    ctx.fillStyle = "#f5f5f5";
    ctx.font = "800 50px Manrope, sans-serif";
    ctx.textAlign = "center";
    const titleLines = wrapText(ctx, data.album.title, innerW, 2);
    titleLines.forEach((line, idx) => ctx.fillText(line, W / 2, titleY + idx * 58));

    const artistY = titleY + titleLines.length * 58 + 8;
    ctx.fillStyle = "rgba(245, 245, 245, 0.65)";
    ctx.font = "500 28px Manrope, sans-serif";
    ctx.fillText(`${data.album.artist} · ${data.album.year}`, W / 2, artistY);
  }

  // Minimal subtle bottom footer
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(245, 245, 245, 0.42)";
  ctx.font = "500 21px Manrope, sans-serif";
  ctx.fillText("Rate the vibe, not the stars · lyniv", W / 2, H - cardPad - 28);

  return canvas;
}

export async function shareCardToBlob(data: ShareCardData): Promise<Blob | null> {
  const canvas = await renderShareCard(data);
  if (!canvas) return null;
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildShareCaption(data: ShareCardData): string {
  const tier = tierById(data.tier);
  return `${tier.emoji} ${tier.name}: ${data.album.title} — ${data.album.artist}. Rate the vibe, not the stars. Lyniv`;
}

/**
 * Renders a 1080x1080 shareable listener profile card showcasing the user's identity,
 * engagement stats, and up to 3 top reviews.
 */
export async function renderProfileShareCard(data: ProfileShareCardData): Promise<HTMLCanvasElement | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  try {
    await document.fonts.ready;
  } catch {
    /* fall back to system fonts */
  }

  const leadReview = data.topReviews[0];
  const [hueA, hueB] = leadReview?.album.hues ?? [150, 290];
  const emerald = "#1DB954";

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, `oklch(0.22 0.07 ${hueA})`);
  bg.addColorStop(0.55, `oklch(0.14 0.04 ${hueB})`);
  bg.addColorStop(1, "oklch(0.11 0.02 250)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(220, 200, 0, 220, 200, 620);
  glow.addColorStop(0, "oklch(0.72 0.19 150 / 0.20)");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const cardPad = 56;
  drawCardFrame(ctx, cardPad);

  const innerX = cardPad + 52;
  const innerRight = W - cardPad - 52;
  const innerW = innerRight - innerX;

  const reviews = data.topReviews.slice(0, 3);
  const [avatarImg, wordmarkImg, ...coverImgs] = await Promise.all([
    data.profile.avatar_url ? loadImage(data.profile.avatar_url) : Promise.resolve(null),
    loadImage("/lyniv-wordmark.png"),
    ...reviews.map((r) => (r.album.coverUrl ? loadImage(r.album.coverUrl) : Promise.resolve(null))),
  ]);

  // Header: Avatar, Display name, @username, stats, and Lyniv wordmark
  const headerY = cardPad + 48;
  const avatarSize = 86;
  const displayName = data.profile.display_name || data.profile.username;
  drawAvatar(ctx, avatarImg, displayName, innerX, headerY, avatarSize);

  const infoX = innerX + avatarSize + 22;
  const maxNameW = innerW - avatarSize - 190;
  ctx.textAlign = "left";
  ctx.fillStyle = "#f5f5f5";
  ctx.font = "800 34px Manrope, sans-serif";
  const nameLine = wrapText(ctx, displayName, maxNameW, 1)[0] ?? displayName;
  ctx.fillText(nameLine, infoX, headerY + 34);

  ctx.fillStyle = "rgba(245, 245, 245, 0.58)";
  ctx.font = "500 22px Manrope, sans-serif";
  ctx.fillText(`@${data.profile.username}`, infoX, headerY + 64);

  ctx.fillStyle = "rgba(245, 245, 245, 0.80)";
  ctx.font = "600 20px Manrope, sans-serif";
  const reviewLabel = data.stats.reviewsCount === 1 ? "review" : "reviews";
  const likeLabel = data.stats.likesCount === 1 ? "like" : "likes";
  const followerLabel = data.stats.followersCount === 1 ? "follower" : "followers";
  ctx.fillText(
    `${data.stats.reviewsCount} ${reviewLabel} · ${data.stats.likesCount} ${likeLabel} · ${data.stats.followersCount} ${followerLabel}`,
    infoX,
    headerY + 94,
  );

  drawWordmark(ctx, wordmarkImg, innerRight, headerY + 26, emerald);

  let cursorY = headerY + 122;

  // Divider + Section Title
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, cursorY);
  ctx.lineTo(innerRight, cursorY);
  ctx.stroke();

  cursorY += 36;
  ctx.textAlign = "left";
  ctx.fillStyle = emerald;
  ctx.font = "800 18px Manrope, sans-serif";
  ctx.fillText("TOP REVIEWS", innerX, cursorY);

  cursorY += 22;

  if (reviews.length === 0) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(245, 245, 245, 0.75)";
    ctx.font = "600 28px Manrope, sans-serif";
    ctx.fillText("Tracking albums by vibe on Lyniv", W / 2, cursorY + 180);
    ctx.fillStyle = "rgba(245, 245, 245, 0.45)";
    ctx.font = "400 22px Manrope, sans-serif";
    ctx.fillText("No reviews logged yet.", W / 2, cursorY + 224);
  } else {
    const rowGap = 18;
    const footerReserve = 72;
    const availableH = H - cardPad - footerReserve - cursorY;
    const rowH = Math.min(188, Math.floor((availableH - rowGap * (reviews.length - 1)) / Math.max(reviews.length, 1)));
    const coverSize = Math.min(132, rowH - 32);

    reviews.forEach((item, idx) => {
      const rowY = cursorY + idx * (rowH + rowGap);
      const tier = tierById(item.tier);
      const accent = tierColor(item.tier);

      ctx.save();
      roundRectPath(ctx, innerX, rowY, innerW, rowH, 24);
      ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      const artX = innerX + 20;
      const artY = rowY + Math.round((rowH - coverSize) / 2);
      drawCover(ctx, coverImgs[idx] ?? null, artX, artY, coverSize, 16, item.album.hues);

      const contentX = artX + coverSize + 24;
      const contentW = innerRight - contentX - 24;

      // Album title + artist
      ctx.textAlign = "left";
      ctx.fillStyle = "#f5f5f5";
      ctx.font = "800 24px Manrope, sans-serif";
      const titleText = wrapText(ctx, item.album.title, contentW - 150, 1)[0] ?? item.album.title;
      ctx.fillText(titleText, contentX, rowY + 42);

      // Right-aligned like count if > 0
      if (item.likeCount > 0) {
        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(245, 245, 245, 0.65)";
        ctx.font = "700 18px Manrope, sans-serif";
        ctx.fillText(`♥ ${item.likeCount}`, innerRight - 22, rowY + 41);
      }

      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(245, 245, 245, 0.60)";
      ctx.font = "500 19px Manrope, sans-serif";
      const artistLine = wrapText(ctx, `${item.album.artist} · ${item.album.year}`, contentW, 1)[0] ?? item.album.artist;
      ctx.fillText(artistLine, contentX, rowY + 70);

      // Compact tier tag with vector emblem
      drawCanvasTierGlyph(ctx, item.tier, contentX + 9, rowY + 95, 18, accent);
      ctx.fillStyle = accent;
      ctx.font = "800 17px Manrope, sans-serif";
      ctx.fillText(tier.name.toUpperCase(), contentX + 25, rowY + 101);

      // Review excerpt
      const excerpt = item.body?.trim() ? `“${item.body.trim()}”` : tier.blurb;
      ctx.fillStyle = "rgba(245, 245, 245, 0.88)";
      ctx.font = "400 19px Manrope, sans-serif";
      const excerptLines = wrapText(ctx, excerpt, contentW, rowH >= 170 ? 2 : 1);
      excerptLines.forEach((line, lineIdx) => {
        ctx.fillText(line, contentX, rowY + 132 + lineIdx * 26);
      });
    });
  }

  // Footer with direct profile path
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(245, 245, 245, 0.45)";
  ctx.font = "500 20px Manrope, sans-serif";
  ctx.fillText(`Rate the vibe, not the stars · lyniv/u/${data.profile.username}`, W / 2, H - cardPad - 26);

  return canvas;
}

export async function profileShareCardToBlob(data: ProfileShareCardData): Promise<Blob | null> {
  const canvas = await renderProfileShareCard(data);
  if (!canvas) return null;
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

export function buildProfileShareCaption(
  data: ProfileShareCardData,
  profileUrl?: string,
): string {
  const name = data.profile.display_name || data.profile.username;
  const base =
    data.topReviews.length === 0
      ? `Check out ${name} (@${data.profile.username}) on Lyniv`
      : `${name} (@${data.profile.username}) on Lyniv — Top reviews: ${data.topReviews
          .slice(0, 3)
          .map((r) => `${r.album.title} — ${r.album.artist} (${tierById(r.tier).name})`)
          .join(" · ")}`;
  return profileUrl ? `${base}\n${profileUrl}` : base;
}
