import QRCode from 'qrcode';

export async function generateQrCodeDataUrl(text: string): Promise<string> {
  try {
    return await QRCode.toDataURL(text, {
      width: 280,
      margin: 2,
      color: {
        dark: '#4A1020', // Handloom wine
        light: '#FAF5EE' // Handloom cream
      }
    });
  } catch (err) {
    console.error('Failed to generate QR code', err);
    return '';
  }
}
