export {
  type HealthDay,
  type HealthWorkout,
  type HealthSnapshot,
  type HealthPreview,
  type ChunkReader,
  validDay,
  createHealthXmlParser,
  parseHealthExport,
  parseHealthChunked,
  parseHealthSummary,
  isHealthSnapshot,
  mergeHealth,
} from '../../packages/form-core/health-import.ts';
import { createHealthXmlParser, type HealthPreview } from '../../packages/form-core/health-import.ts';

export async function parseHealthFile(
  file: Blob,
  earliest: string,
  latest: string,
  options: { signal?: AbortSignal; onProgress?: (percent: number) => void } = {}
): Promise<HealthPreview> {
  const parser = createHealthXmlParser(earliest, latest);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const chunkSize = 512 * 1024;
  const checkCancelled = () => {
    if (options.signal?.aborted) throw new DOMException('Import cancelled.', 'AbortError');
  };
  for (let offset = 0; offset < file.size; offset += chunkSize) {
    checkCancelled();
    const bytes = await file.slice(offset, offset + chunkSize).arrayBuffer();
    checkCancelled();
    parser.write(decoder.decode(bytes, { stream: true }));
    options.onProgress?.(Math.min(100, Math.round((Math.min(offset + chunkSize, file.size) / file.size) * 100)));
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  checkCancelled();
  parser.write(decoder.decode());
  return parser.finish();
}
