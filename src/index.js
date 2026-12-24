export { detectBinaries, requireBinaries } from './wolfie-detect.js';
export { runYtDlp, runFfprobe } from './wolfie-runner.js';
export {
  sanitizeMediaFilename,
  formatDuration,
  resolveTrackMetadata,
  buildLrcSearchQueries
} from './wolfie-metadata.js';
export { probeVideoInfo, probeYouTubeInfo } from './wolfie-probe.js';
export {
  searchYouTube,
  extractPlaylist,
  resolveYouTubeTarget,
  getInfo,
  downloadVideo,
  downloadAudio
} from './wolfie-core.js';
export {
  DEFAULT_TEMP_DIR,
  ensureDir,
  removeFileSafe,
  generateTimestampId,
  cleanupExpiredFiles,
  mapWithConcurrency
} from './wolfie-utils.js';

import * as core from './wolfie-core.js';
import * as probe from './wolfie-probe.js';
import * as metadata from './wolfie-metadata.js';
import * as detect from './wolfie-detect.js';
import * as utils from './wolfie-utils.js';

export default {
  ...core,
  ...probe,
  ...metadata,
  ...detect,
  ...utils
};