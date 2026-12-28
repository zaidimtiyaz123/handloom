import sharp from 'sharp';
import fs from 'fs';

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

async function run() {
  const { data, info } = await sharp('public/assets/aistudio/saree_base.jpeg')
    .raw()
    .toBuffer({ resolveWithObject: true });

  let fabric = 0, bg = 0, gold = 0;
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i+1], b = data[i+2];
    const [h, s, l] = rgbToHsl(r, g, b);
    if (l > 55 && s < 30) bg++;
    else if (h >= 30 && h <= 60 && s > 25 && l > 30) gold++;
    else fabric++;
  }
  console.log(`Fabric: ${fabric}, Background: ${bg}, Gold: ${gold}`);
}
run();
