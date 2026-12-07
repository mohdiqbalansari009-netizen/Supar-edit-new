import type { VideoAnalysisResult } from '../types/analysis';

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseTimestampToSeconds(ts: string): number {
  const match = ts.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function buildMarkdownReport(result: VideoAnalysisResult): string {
  const lines: string[] = [];
  lines.push(`# SUPER EDIT — AI Video & Shorts Studio Report`);
  lines.push('');
  lines.push(`- **Project**: ${result.sourceLabel}`);
  lines.push(`- **Source**: ${result.sourceType === 'youtube' ? result.youtubeUrl || 'YouTube Link' : 'Uploaded Video'}`);
  lines.push(`- **SEO Language**: ${result.outputLanguage}`);
  lines.push(`- **AI Model**: ${result.modelUsed} (Strict Zero-Cost Free Tier)`);
  lines.push(`- **Generated**: ${new Date(result.createdAt).toLocaleString()}`);
  lines.push('');

  lines.push(`## 1. Complete Video Analysis`);
  lines.push(`- **Category**: ${result.videoAnalysis.category}`);
  lines.push(`- **Topic**: ${result.videoAnalysis.topic}`);
  lines.push(`- **Summary**: ${result.videoAnalysis.summary}`);
  lines.push(`- **Beginning**: ${result.videoAnalysis.beginning}`);
  lines.push(`- **Middle**: ${result.videoAnalysis.middle}`);
  lines.push(`- **Ending**: ${result.videoAnalysis.ending}`);
  lines.push(`- **Voice & Audio**: ${result.videoAnalysis.voiceAndAudioStyle}`);
  lines.push(`- **Background Music**: ${result.videoAnalysis.backgroundMusic}`);
  lines.push('');
  lines.push(`### Spoken Dialogue Transcript`);
  lines.push(result.videoAnalysis.spokenDialogueTranscript || 'No spoken dialogue detected.');
  lines.push('');

  if (result.videoAnalysis.scenes.length > 0) {
    lines.push(`### Scene-by-Scene Breakdown`);
    for (const s of result.videoAnalysis.scenes) {
      lines.push(`- **[${s.timestamp}] (${s.importance})** — Visual: ${s.visual} | Dialogue: ${s.dialogue || 'None'} | Audio: ${s.audioAndMusic} | Caption: ${s.onScreenCaption || 'None'}`);
    }
    lines.push('');
  }

  lines.push(`## 2. Automatic SEO Package`);
  lines.push(`### Best Recommended Title`);
  lines.push(`${result.seo.recommendedTitle}`);
  if (result.seo.recommendedTitleReason) {
    lines.push(`*Why it works:* ${result.seo.recommendedTitleReason}`);
  }
  lines.push('');
  lines.push(`### 5 SEO Titles`);
  result.seo.titles.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
  lines.push('');
  lines.push(`### SEO Description`);
  lines.push(result.seo.description);
  lines.push('');
  lines.push(`### Hashtags`);
  lines.push(result.seo.hashtags.join(' '));
  lines.push('');
  lines.push(`### YouTube Tags`);
  lines.push(result.seo.tags.join(', '));
  lines.push('');
  lines.push(`### Focus Keywords`);
  lines.push(result.seo.keywords.join(', '));
  lines.push('');
  lines.push(`### Target Audience`);
  lines.push(result.seo.targetAudience);
  lines.push('');
  lines.push(`### Suggested Pinned Comment`);
  lines.push(result.seo.suggestedPinnedComment);
  lines.push('');
  lines.push(`### Search Metadata Strategy`);
  lines.push(result.seo.searchMetadataNotes);
  lines.push('');

  lines.push(`## 3. 9:16 Thumbnail Concepts & Prompts`);
  result.thumbnailConcepts.forEach((c, idx) => {
    lines.push(`### Design ${idx + 1}: ${c.styleName}`);
    lines.push(`- **Headline**: ${c.headline}`);
    lines.push(`- **Subheadline**: ${c.subheadline}`);
    lines.push(`- **Subject Focus**: ${c.subjectFocus}`);
    lines.push(`- **Background Mood**: ${c.backgroundMood}`);
    lines.push(`- **AI Visual Prompt**: ${c.externalAiImagePrompt}`);
    lines.push('');
  });

  lines.push(`## 4. Missing Parts & Continuity Detector`);
  lines.push(`> ${result.missingParts.disclaimer}`);
  lines.push('');
  lines.push(result.missingParts.overallContinuitySummary);
  lines.push('');
  if (result.missingParts.issues.length === 0) {
    lines.push('No major continuity issues detected.');
  } else {
    result.missingParts.issues.forEach((issue, idx) => {
      lines.push(`### ${idx + 1}. [${issue.timestamp}] ${issue.issueType} (${issue.severity})`);
      lines.push(`- **Problem**: ${issue.problemDescription}`);
      lines.push(`- **Suggested Correction**: ${issue.suggestedCorrection}`);
      lines.push(`- **Replacement Scene**: ${issue.suggestedReplacementScene}`);
      if (issue.aiVisualPrompt) {
        lines.push(`- **AI Visual Prompt**: ${issue.aiVisualPrompt}`);
      }
      lines.push('');
    });
  }

  lines.push(`## 5. Video Improvement & Editing Suggestions`);
  lines.push(`- **Opening Hook**: ${result.improvements.openingHook}`);
  lines.push(`- **Better Ending**: ${result.improvements.betterEnding}`);
  lines.push('');
  lines.push(`### Viewer Retention Improvements`);
  result.improvements.viewerRetentionTips.forEach((tip) => lines.push(`- ${tip}`));
  lines.push('');
  lines.push(`### Caption Improvements`);
  result.improvements.captionImprovements.forEach((tip) => lines.push(`- ${tip}`));
  lines.push('');
  lines.push(`### Editing Suggestions`);
  result.improvements.editingSuggestions.forEach((tip) => lines.push(`- ${tip}`));
  lines.push('');
  if (result.improvements.soundEffects.length > 0) {
    lines.push(`### Sound Effects`);
    result.improvements.soundEffects.forEach((sfx) =>
      lines.push(`- **[${sfx.timestamp}] ${sfx.effect}**: ${sfx.purpose}`),
    );
    lines.push('');
  }
  if (result.improvements.sceneTransitions.length > 0) {
    lines.push(`### Scene Transitions`);
    result.improvements.sceneTransitions.forEach((tr) =>
      lines.push(`- **[${tr.atTimestamp}] ${tr.transition}**: ${tr.reason}`),
    );
    lines.push('');
  }

  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function extractVideoFrame(videoUrl: string, targetSeconds: number): Promise<string | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = videoUrl;

    let done = false;
    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };

    const fail = () => {
      if (done) return;
      done = true;
      cleanup();
      resolve(null);
    };

    const timer = setTimeout(fail, 6000);

    video.onloadedmetadata = () => {
      const clamped = Math.min(
        Math.max(0.2, targetSeconds),
        Math.max(0.2, (video.duration || 3) - 0.2),
      );
      video.currentTime = clamped;
    };

    video.onseeked = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 720;
        canvas.height = video.videoHeight || 1280;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          resolve(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        cleanup();
        resolve(dataUrl);
      } catch {
        cleanup();
        resolve(null);
      }
    };

    video.onerror = fail;
  });
}
