import jsPDF from 'jspdf';
import { SareeDesign } from '../types';

async function imageUrlToJpegDataUrl(url: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load error'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 540;
    canvas.height = img.naturalHeight || 650;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    return null;
  }
}

export async function exportDesignSheetPdf(
  design: SareeDesign,
  overrideImageUrl?: string
): Promise<{ success: boolean; filename?: string; error?: string }> {
  try {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;

    // Background tint
    doc.setFillColor(250, 245, 238);
    doc.rect(0, 0, pageWidth, 297, 'F');

    // Header Banner
    doc.setFillColor(74, 16, 32);
    doc.rect(0, 0, pageWidth, 26, 'F');

    doc.setTextColor(201, 162, 75);
    doc.setFont('times', 'bold');
    doc.setFontSize(16);
    doc.text('Digital Handloom Design Network', margin, 12);

    doc.setTextColor(245, 235, 221);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Traditional Weaves | Modern Technology | Your Style', margin, 18);

    // Date and ID
    doc.setTextColor(201, 162, 75);
    doc.setFontSize(8);
    doc.text(`Design ID: ${design.id.toUpperCase()}`, pageWidth - margin - 52, 12);
    doc.text(`Exported: ${new Date().toLocaleDateString()}`, pageWidth - margin - 52, 18);

    // Gold Divider Line
    doc.setDrawColor(201, 162, 75);
    doc.setLineWidth(0.8);
    doc.line(margin, 30, pageWidth - margin, 30);

    // Title
    doc.setTextColor(43, 26, 20);
    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.text(design.title, margin, 38, { maxWidth: contentWidth });

    // Embed saree image via canvas conversion so relative paths & PNG/WebP always embed cleanly
    const currentY = 45;
    const imgSrc = overrideImageUrl || design.currentImageUrl || design.originalImageUrl;
    const jpegDataUrl = await imageUrlToJpegDataUrl(imgSrc);
    if (jpegDataUrl) {
      doc.addImage(jpegDataUrl, 'JPEG', margin, currentY, 68, 86);
    }

    // Right Column Specifications
    const rightColX = margin + 74;
    let textY = currentY + 6;

    doc.setTextColor(107, 26, 47);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('DESIGN SPECIFICATIONS', rightColX, textY);
    textY += 6;

    doc.setDrawColor(228, 211, 176);
    doc.setLineWidth(0.3);
    doc.line(rightColX, textY - 2, pageWidth - margin, textY - 2);

    const specRows: [string, string][] = [
      ['Fabric Weave:', design.fabric || 'Silk'],
      ['Region Style:', design.region || 'India'],
      ['Occasion:', design.occasion || 'Festive'],
      ['Active Colour:', `${design.currentColor.name} (${design.currentColor.hex})`],
      ['Border Style:', design.borderConfig && design.borderConfig.size !== 'original'
        ? `${design.borderConfig.size} / ${design.borderConfig.pattern} (${design.borderConfig.metallicFinish})`
        : design.borderStyle || 'Traditional Border'],
      ['Pallu Style:', design.palluStyle || 'Woven Pallu'],
    ];

    doc.setFontSize(9);
    specRows.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(122, 102, 86);
      doc.text(label, rightColX, textY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(43, 26, 20);
      doc.text(value, rightColX + 30, textY, { maxWidth: contentWidth - 104 });
      textY += 8;
    });

    textY += 4;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(107, 26, 47);
    doc.text('MOTIFS', rightColX, textY);
    textY += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(43, 26, 20);
    doc.text((design.motifs || []).join('  •  ') || 'Traditional motif', rightColX, textY, { maxWidth: contentWidth - 74 });

    // Prompt Box
    const promptY = 144;
    doc.setFillColor(245, 235, 221);
    doc.roundedRect(margin, promptY, contentWidth, 38, 3, 3, 'F');
    doc.setDrawColor(228, 211, 176);
    doc.roundedRect(margin, promptY, contentWidth, 38, 3, 3, 'S');

    doc.setTextColor(107, 26, 47);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('DESIGN DESCRIPTION', margin + 5, promptY + 7);

    doc.setTextColor(43, 26, 20);
    doc.setFont('times', 'italic');
    doc.setFontSize(8.5);
    doc.text(`"${design.prompt}"`, margin + 5, promptY + 14, { maxWidth: contentWidth - 10 });

    // Brand Footer Disclaimer
    const infoY = 194;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, infoY, contentWidth, 28, 3, 3, 'F');
    doc.setDrawColor(201, 162, 75);
    doc.roundedRect(margin, infoY, contentWidth, 28, 3, 3, 'S');

    doc.setTextColor(107, 26, 47);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('DIGITAL DESIGN SPECIFICATION NOTICE', margin + 5, infoY + 8);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(70, 70, 70);
    doc.setFontSize(8);
    doc.text(
      'This specification sheet documents a digital design and colour preview created in the Digital Handloom Design Network. It does not certify physical fabric composition, GI tagging, or Silk Mark status.',
      margin + 5,
      infoY + 15,
      { maxWidth: contentWidth - 10 }
    );

    doc.setFontSize(7.5);
    doc.setTextColor(122, 102, 86);
    doc.text('Digital Handloom Design Network — Traditional Weaves • Modern Technology', margin, 285);

    const slug = design.currentColor.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = `handloom-${slug}-${design.id}.pdf`;
    doc.save(filename);
    return { success: true, filename };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'PDF export failed.',
    };
  }
}
