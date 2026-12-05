import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type ConcatItem = { type: "audio"; path: string } | { type: "silence"; ms: number };

/**
 * Build the ffmpeg filter_complex that decodes every input (real audio
 * files and lavfi-generated silence) to a common format and concatenates
 * them in order. Using the concat *filter* (not the concat demuxer) lets us
 * mix arbitrary source codecs (whatever the browser recorded — webm/opus,
 * ogg, etc.) with generated silence in one pass, rather than requiring a
 * pre-normalize step per clip.
 */
function buildArgs(items: ConcatItem[], outputPath: string, format: "mp3" | "wav"): string[] {
  const args: string[] = ["-y"];
  const filterParts: string[] = [];
  const labels: string[] = [];

  items.forEach((item, i) => {
    if (item.type === "silence") {
      args.push("-f", "lavfi", "-t", (Math.max(item.ms, 0) / 1000).toFixed(3), "-i", "anullsrc=r=44100:cl=mono");
    } else {
      args.push("-i", item.path);
    }
    filterParts.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=mono[a${i}]`);
    labels.push(`[a${i}]`);
  });

  const filterComplex = `${filterParts.join(";")};${labels.join("")}concat=n=${items.length}:v=0:a=1[out]`;
  args.push("-filter_complex", filterComplex, "-map", "[out]", "-ar", "44100", "-ac", "1");

  if (format === "mp3") {
    args.push("-codec:a", "libmp3lame", "-b:a", "128k");
  }
  args.push(outputPath);
  return args;
}

export async function concatToFile(
  items: ConcatItem[],
  outputPath: string,
  format: "mp3" | "wav" = "mp3",
  metadata?: Record<string, string>
) {
  if (items.length === 0) throw new Error("Nothing to concatenate.");
  const args = buildArgs(items, outputPath, format);
  if (metadata) {
    const metaArgs: string[] = [];
    for (const [k, v] of Object.entries(metadata)) metaArgs.push("-metadata", `${k}=${v}`);
    args.splice(args.length - 1, 0, ...metaArgs);
  }
  try {
    await execFileAsync("ffmpeg", args, { maxBuffer: 1024 * 1024 * 20 });
  } catch (err) {
    const stderr = (err as { stderr?: string }).stderr ?? (err as Error).message;
    throw new Error(`ffmpeg failed: ${stderr.slice(-2000)}`);
  }
}

/** Concatenate already-encoded MP3s (e.g. per-chapter files) into one, without re-encoding. */
export async function concatMp3sCopy(inputPaths: string[], outputPath: string, metadata?: Record<string, string>) {
  if (inputPaths.length === 0) throw new Error("Nothing to concatenate.");
  const args: string[] = ["-y"];
  const filterParts: string[] = [];
  const labels: string[] = [];
  inputPaths.forEach((p, i) => {
    args.push("-i", p);
    filterParts.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=mono[a${i}]`);
    labels.push(`[a${i}]`);
  });
  const filterComplex = `${filterParts.join(";")};${labels.join("")}concat=n=${inputPaths.length}:v=0:a=1[out]`;
  args.push("-filter_complex", filterComplex, "-map", "[out]", "-ar", "44100", "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "128k");
  if (metadata) {
    for (const [k, v] of Object.entries(metadata)) args.push("-metadata", `${k}=${v}`);
  }
  args.push(outputPath);
  try {
    await execFileAsync("ffmpeg", args, { maxBuffer: 1024 * 1024 * 20 });
  } catch (err) {
    const stderr = (err as { stderr?: string }).stderr ?? (err as Error).message;
    throw new Error(`ffmpeg failed: ${stderr.slice(-2000)}`);
  }
}

export async function probeDurationSeconds(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ]);
    const seconds = parseFloat(stdout.trim());
    return Number.isFinite(seconds) ? seconds : null;
  } catch {
    return null;
  }
}

/** Embed cover art into an MP3's ID3 tags as an attached picture (doc §36). */
export async function embedCoverArt(mp3Path: string, coverImagePath: string): Promise<void> {
  const tmpPath = `${mp3Path}.withcover.mp3`;
  const args = [
    "-y",
    "-i",
    mp3Path,
    "-i",
    coverImagePath,
    "-map",
    "0:a",
    "-map",
    "1:v",
    "-c:a",
    "copy",
    "-c:v",
    "mjpeg",
    "-id3v2_version",
    "3",
    "-metadata:s:v",
    "title=Album cover",
    "-metadata:s:v",
    "comment=Cover (front)",
    "-disposition:v:0",
    "attached_pic",
    tmpPath,
  ];
  try {
    await execFileAsync("ffmpeg", args, { maxBuffer: 1024 * 1024 * 20 });
    const fs = await import("node:fs");
    fs.renameSync(tmpPath, mp3Path);
  } catch (err) {
    const stderr = (err as { stderr?: string }).stderr ?? (err as Error).message;
    throw new Error(`ffmpeg cover embed failed: ${stderr.slice(-2000)}`);
  }
}
