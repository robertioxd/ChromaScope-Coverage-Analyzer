export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface AnalysisResult {
  totalPixels: number;
  whitePixels: number;
  targetPixels: number;
  otherPixels: number;
  coveragePercentage: number; // target / total
  maskUrl: string; // Data URL of the black/white mask
  detectedColor: RGB;
}

export interface AnalysisConfig {
  whiteThreshold: number; // 0-255, how close to 255 to be considered white
  colorTolerance: number; // 0-100, deviation allowed for target color
}