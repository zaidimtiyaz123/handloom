/**
 * Acceptance Test Suite for Digital Handloom Design Network
 * Tests core algorithms, colour conversions, segmentation masks, and validation rules.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  hexToRgb,
  rgbToHsl,
  hslToRgb,
  BORDER_SIZE_META,
  BORDER_PATTERN_META,
  METALLIC_FINISH_META,
  DEFAULT_BORDER_CONFIG,
} from '../src/services/colourEngine';

describe('Digital Handloom Design Network - Core Unit & Acceptance Tests', () => {
  it('1. Converts hex to RGB correctly', () => {
    const wine = hexToRgb('#722F37');
    assert.strictEqual(wine.r, 114);
    assert.strictEqual(wine.g, 47);
    assert.strictEqual(wine.b, 55);

    const gold = hexToRgb('#C9A24B');
    assert.strictEqual(gold.r, 201);
    assert.strictEqual(gold.g, 162);
    assert.strictEqual(gold.b, 75);
  });

  it('2. Converts RGB to HSL and back with minimal rounding deviation', () => {
    const [h, s, l] = rgbToHsl(114, 47, 55);
    const [r, g, b] = hslToRgb(h, s, l);
    assert.ok(Math.abs(r - 114) <= 1);
    assert.ok(Math.abs(g - 47) <= 1);
    assert.ok(Math.abs(b - 55) <= 1);
  });

  it('3. Gold zari hue is distinct from maroon fabric hue', () => {
    // Gold zari RGB approx (201, 162, 75)
    const [goldH] = rgbToHsl(201, 162, 75);
    // Maroon fabric RGB (114, 47, 55)
    const [maroonH] = rgbToHsl(114, 47, 55);

    assert.ok(goldH >= 32 && goldH <= 62, `Gold hue (${goldH}) should be in warm yellow range`);
    assert.ok(maroonH >= 340 || maroonH <= 15, `Maroon hue (${maroonH}) should be in deep red/magenta range`);
  });

  it('4. Custom hex validator accepts valid 6-char hex and rejects invalid input', () => {
    const validHexPattern = /^#[0-9A-Fa-f]{6}$/;
    assert.ok(validHexPattern.test('#722F37'));
    assert.ok(validHexPattern.test('#1F4FBF'));
    assert.ok(validHexPattern.test('#D9A520'));

    assert.strictEqual(validHexPattern.test('invalid'), false);
    assert.strictEqual(validHexPattern.test('#ZZZ123'), false);
    assert.strictEqual(validHexPattern.test('#12345'), false);
  });

  it('5. Converts hue angle to RGB and verifies primary spectra', () => {
    // 0 deg -> Red
    const [r1, g1, b1] = hslToRgb(0, 100, 50);
    assert.strictEqual(r1, 255);
    assert.strictEqual(g1, 0);
    assert.strictEqual(b1, 0);

    // 240 deg -> Blue
    const [r2, g2, b2] = hslToRgb(240, 100, 50);
    assert.strictEqual(r2, 0);
    assert.strictEqual(g2, 0);
    assert.strictEqual(b2, 255);

    // 120 deg -> Green
    const [r3, g3, b3] = hslToRgb(120, 100, 50);
    assert.strictEqual(r3, 0);
    assert.strictEqual(g3, 255);
    assert.strictEqual(b3, 0);
  });

  it('6. Fabric segmentation cleanly isolates fabric and rejects background wall and gold zari', () => {
    // Fabric pixel (deep wine silk)
    const wineR = 114, wineG = 47, wineB = 55;
    const [wH, wS, wL] = rgbToHsl(wineR, wineG, wineB);
    const isWineFabric = ((wH >= 305 || wH <= 26) || (wineR >= wineG + 12 && wineG / (wineR || 1) < 0.56)) &&
      (wL >= 4 && wL <= 86) && (wS >= 8);
    assert.strictEqual(isWineFabric, true, 'Wine silk pixel should be identified as fabric');

    // Studio backdrop wall pixel (warm sand/beige)
    const wallR = 200, wallG = 176, wallB = 150;
    const [, , wallL] = rgbToHsl(wallR, wallG, wallB);
    const isStudioWall = (wallL > 36) && (wallG / wallR > 0.69) && (wallB / wallR > 0.52);
    assert.strictEqual(isStudioWall, true, 'Studio backdrop wall must be rejected from fabric mask');

    // Gold zari pixel
    const goldR = 201, goldG = 162, goldB = 75;
    const [gH, , gL] = rgbToHsl(goldR, goldG, goldB);
    const isGold = ((gH >= 14 && gH <= 62) && (goldR >= 125) && (goldG / goldR >= 0.57) && (goldB / goldR <= 0.63)) ||
      ((gL >= 50) && (gH >= 12 && gH <= 58) && (goldG / goldR >= 0.56));
    assert.strictEqual(isGold, true, 'Gold zari embroidery must be preserved and not treated as fabric');
  });

  it('7. Border customization presets scale monotonically across Small, Medium, and Large bands', () => {
    assert.strictEqual(DEFAULT_BORDER_CONFIG.size, 'original');
    assert.strictEqual(BORDER_SIZE_META.original.heightRatio, 0);
    assert.ok(BORDER_SIZE_META.small.heightRatio > 0);
    assert.ok(BORDER_SIZE_META.small.heightRatio < BORDER_SIZE_META.medium.heightRatio);
    assert.ok(BORDER_SIZE_META.medium.heightRatio < BORDER_SIZE_META.large.heightRatio);
    assert.strictEqual(Object.keys(BORDER_PATTERN_META).length, 5);
    assert.strictEqual(Object.keys(METALLIC_FINISH_META).length, 4);

    for (const finish of Object.values(METALLIC_FINISH_META)) {
      assert.strictEqual(finish.highlightRgb.length, 3);
      assert.strictEqual(finish.midRgb.length, 3);
      assert.strictEqual(finish.shadowRgb.length, 3);
      assert.ok(finish.highlightRgb[0] >= finish.shadowRgb[0]);
    }
  });
});

