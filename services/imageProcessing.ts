import { RGB, AnalysisResult, AnalysisConfig } from '../types';

// Helper to calculate Euclidean distance between two colors
const colorDistance = (c1: RGB, c2: RGB) => {
  return Math.sqrt(
    Math.pow(c1.r - c2.r, 2) +
    Math.pow(c1.g - c2.g, 2) +
    Math.pow(c1.b - c2.b, 2)
  );
};

export const processImage = (
  imageSrc: string,
  config: AnalysisConfig,
  manualTargetColor?: RGB
): Promise<AnalysisResult> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error("Could not get canvas context"));
        return;
      }

      // Limit resolution for performance if needed, but keep high for accuracy
      // For this app, exact pixel count is important, so we keep original size unless massive.
      const width = img.width;
      const height = img.height;
      canvas.width = width;
      canvas.height = height;

      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      const totalPixels = width * height;

      let whiteCount = 0;
      let targetCount = 0;
      let otherCount = 0;
      
      // Buckets for finding dominant non-white color
      let rSum = 0, gSum = 0, bSum = 0, nonWhiteCount = 0;

      // First pass: Identify "White" and accumulate non-white pixels to find dominant color
      // if manualTargetColor is NOT provided.
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // alpha data[i+3] ignored for now, assuming opaque paste or white bg

        // Check if white
        if (r > config.whiteThreshold && g > config.whiteThreshold && b > config.whiteThreshold) {
          whiteCount++;
        } else {
          rSum += r;
          gSum += g;
          bSum += b;
          nonWhiteCount++;
        }
      }

      // Determine Target Color
      let targetColor: RGB;
      if (manualTargetColor) {
        targetColor = manualTargetColor;
      } else {
        // Calculate average of non-white pixels as the "Dominant Color"
        // This is a simple heuristic. For complex images, histogram analysis is better.
        // For scribbles on white board, average is usually sufficient to find the ink color.
        if (nonWhiteCount > 0) {
          targetColor = {
            r: Math.round(rSum / nonWhiteCount),
            g: Math.round(gSum / nonWhiteCount),
            b: Math.round(bSum / nonWhiteCount)
          };
        } else {
          // Fallback if image is pure white
          targetColor = { r: 0, g: 0, b: 0 }; 
        }
      }

      // Second Pass: Calculate precise coverage based on Target Color and generate Mask
      // We create a new ImageData for the mask
      const maskImageData = ctx.createImageData(width, height);
      const maskData = maskImageData.data;

      // Max distance possible is sqrt(255^2 * 3) approx 441.
      // Tolerance 0-100 maps to distance threshold.
      const distanceThreshold = (config.colorTolerance / 100) * 441;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const current: RGB = { r, g, b };
        const dist = colorDistance(current, targetColor);

        // Check if matches target color
        if (dist <= distanceThreshold) {
          targetCount++;
          // Set mask pixel to the target color (or a distinct color like Red for visibility)
          maskData[i] = targetColor.r;
          maskData[i + 1] = targetColor.g;
          maskData[i + 2] = targetColor.b;
          maskData[i + 3] = 255; // Alpha
        } else if (r > config.whiteThreshold && g > config.whiteThreshold && b > config.whiteThreshold) {
          // It is white/background
          // Mask transparent or white
          maskData[i] = 255;
          maskData[i + 1] = 255;
          maskData[i + 2] = 255;
          maskData[i + 3] = 0; // Transparent
        } else {
            // It is neither white nor target (noise/other)
            otherCount++;
            maskData[i] = 200;
            maskData[i + 1] = 200;
            maskData[i + 2] = 200;
            maskData[i + 3] = 50; // Semi-transparent grey
        }
      }

      ctx.putImageData(maskImageData, 0, 0);
      const maskUrl = canvas.toDataURL();

      resolve({
        totalPixels,
        whitePixels: whiteCount,
        targetPixels: targetCount,
        otherPixels: otherCount,
        coveragePercentage: (targetCount / totalPixels) * 100,
        maskUrl,
        detectedColor: targetColor
      });
    };
    img.onerror = (err) => reject(err);
    img.src = imageSrc;
  });
};

export const rgbToHex = (c: RGB): string => {
  return "#" + ((1 << 24) + (c.r << 16) + (c.g << 8) + c.b).toString(16).slice(1);
};

export const hexToRgb = (hex: string): RGB => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 0, b: 0 };
};