/**
 * Client-side neural background removal via @imgly/background-removal (ONNX/WASM).
 * Understands human silhouettes, hair, silk, white-on-white dresses, lace, and jewelry.
 * Runs 100% in the admin's browser with zero API keys or server cost.
 */
export interface AiCutoutProgress {
  label: string;
  percent: number;
}

export async function runBrowserAiBackgroundRemoval(
  input: Blob | string,
  onProgress?: (p: AiCutoutProgress) => void
): Promise<Blob> {
  onProgress?.({ label: "Loading AI segmentation engine...", percent: 5 });

  const { removeBackground } = await import("@imgly/background-removal");

  const config = {
    model: "isnet_fp16" as const,
    output: {
      format: "image/png" as const,
      quality: 0.92,
    },
    progress: (key: string, current: number, total: number) => {
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
      const isModelFetch = key.toLowerCase().includes("fetch") || key.toLowerCase().includes("model");
      onProgress?.({
        label: isModelFetch
          ? "Downloading AI cutout model (cached after first use)..."
          : "Separating subject from background...",
        percent: Math.round(isModelFetch ? 8 + ratio * 55 : 65 + ratio * 33),
      });
    },
  };

  try {
    return await removeBackground(input, config);
  } catch {
    // Fallback to quantized model if FP16 is unsupported on this device/GPU
    onProgress?.({ label: "Retrying with lightweight compatibility model...", percent: 20 });
    return await removeBackground(input, {
      ...config,
      model: "isnet_quint8" as const,
    });
  }
}
