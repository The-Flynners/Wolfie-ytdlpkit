export function sanitizeMediaFilename(rawName, fallback = 'Unknown') {
  const cleaned = String(rawName || '')
    .replace(/[/\\?%*:|"<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

export function formatDuration(seconds) {
  if (!seconds || Number.isNaN(Number(seconds))) return '0:00';
  const total = Math.floor(Number(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function resolveTrackMetadata(rawTitle, channelName = '') {
  const cleanChannel = String(channelName || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\b(Official|VEVO|Records|Music|Channel)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const titleStr = String(rawTitle || 'Unknown Track')
    .replace(
      /\s*[\[(](?:Official\s*)?(?:Music\s*)?(?:Video|Audio|Lyric\s*Video|Lyrics|MV|HD|4K|Visualizer)[\])]/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();

  const dashMatch = titleStr.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dashMatch) {
    return {
      artist: sanitizeMediaFilename(dashMatch[1], cleanChannel || 'Unknown Artist'),
      title: sanitizeMediaFilename(dashMatch[2], titleStr)
    };
  }

  return {
    artist: sanitizeMediaFilename(cleanChannel, 'Unknown Artist'),
    title: sanitizeMediaFilename(titleStr, 'Unknown Track')
  };
}

export function buildLrcSearchQueries(trackTitle, trackArtist = '') {
  const cleanTitle = String(trackTitle || '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[_|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanArtist = String(trackArtist || '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\b(?:1theK|Stone Music|SMTOWN|HYBE LABELS|JYP Entertainment|YG Entertainment)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const queries = [
    `${cleanArtist} ${cleanTitle}`.trim(),
    cleanTitle,
    String(trackTitle || '').trim()
  ].filter(Boolean);

  return [...new Set(queries)];
}